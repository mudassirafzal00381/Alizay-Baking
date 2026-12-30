import { toNumber } from './format';
import { customerPhoto } from './image';
import { getSourceKey, sourceLabel, SOURCES } from './orderSource';
import { packOf } from '../../customer-app/src/utils/units.js';
import { orderCode, paymentLabel } from './orderStatus';

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const row = (label, value) => (value && value !== 'Not selected' ? `<p><b>${label}:</b> ${escapeHtml(value)}</p>` : '');
const money = (value) => `PKR ${Math.round(toNumber(value)).toLocaleString('en-US')}`;

const itemRows = (order, details) => (order.products || order.items || []).map((item) => {
  const choice = item.customization || {};
  const photo = customerPhoto(choice.designImageUrl);
  return `<section><h2>${escapeHtml(item.quantity || 1)} × ${escapeHtml(item.productName || item.name)}${packOf(item) || choice.size ? ` (${escapeHtml(packOf(item) || choice.size)})` : ''}${item.eggless ? ' · EGGLESS' : ''}</h2>${details ? `
    ${row('Flavour', choice.flavor)}${row('Shape', choice.shape)}${row('Layers', choice.layers)}${row('Frosting', choice.frosting)}
    ${row('Theme', choice.theme || choice.themeColor)}${row('Decoration', choice.decoration)}
    ${choice.message ? `<p class="message">Message on cake: ${escapeHtml(choice.message)}</p>` : ''}
    ${row('Request', choice.specialInstructions)}${photo ? `<img src="${escapeHtml(photo)}" alt="">` : ''}` : ''}</section>`;
}).join('');

// kind "kitchen": what to bake, without prices, phone or address.
// kind "delivery": where to bring it and how much to collect.
export const buildSlip = (order, kind) => {
  const isKitchen = kind === 'kitchen';
  const isPickup = order.fulfillmentType === 'pickup';
  const due = toNumber(order.totalAmount) - toNumber(order.advancePaid);
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(orderCode(order))} ${isKitchen ? 'kitchen' : 'delivery'}</title><style>
    @page { margin: 8mm; } body { font: 14px Arial, sans-serif; max-width: 400px; margin: 0 auto; color: #000; }
    h1 { font-size: 24px; margin: 4px 0; } h2 { font-size: 16px; margin: 8px 0 4px; } p { margin: 3px 0; overflow-wrap: anywhere; }
    header, section { border-bottom: 1px dashed #000; padding-bottom: 8px; } .message { border: 2px solid #000; padding: 6px; font-weight: bold; }
    img { max-width: 100%; max-height: 220px; } .total { font-size: 20px; font-weight: bold; margin-top: 8px; }
  </style></head><body>
    <header><p>Alizay Baking · ${isKitchen ? 'KITCHEN SLIP' : 'DELIVERY SLIP'}</p><h1>${escapeHtml(orderCode(order))}</h1>
    <p>${SOURCES[getSourceKey(order)].emoji} ${escapeHtml(sourceLabel(order))}</p>
    <p><b>${isPickup ? 'Pickup' : 'Delivery'}:</b> ${escapeHtml(order.deliveryDate || 'N/A')} (${escapeHtml(order.deliveryTime || 'N/A')})</p>
    <p><b>Customer:</b> ${escapeHtml(order.userName || 'Guest')}</p>
    ${isKitchen ? '' : `${row('Phone', order.userPhone || order.shippingAddress?.phone)}${isPickup ? '' : row('Address', [order.deliveryAddress, order.deliveryArea, order.deliveryCity].filter(Boolean).join(', ')) + row('Landmark', order.landmark)}`}</header>
    ${itemRows(order, isKitchen)}
    ${row('Note from customer', order.specialInstructions)}
    ${isKitchen ? row('Notes for the baking team', order.bakeryNotes) : `
      ${toNumber(order.deliveryFee) > 0 ? `<p>Delivery charges: ${money(order.deliveryFee)}</p>` : ''}
      ${toNumber(order.advancePaid) > 0 ? `<p>Total: ${money(order.totalAmount)}</p><p>Advance paid: ${money(order.advancePaid)}</p>` : ''}
      <p class="total">To collect: ${money(due)}</p><p>${escapeHtml(paymentLabel(order))}</p>`}
  </body></html>`;
};

// Prints in a hidden frame, so that pop-up blockers do not matter
export const printSlip = (order, kind) => {
  const frame = document.createElement('iframe');
  frame.title = 'Print';
  frame.setAttribute('sandbox', 'allow-same-origin allow-modals'); // no scripts
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
  frame.onload = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 60000); // some browsers return before the print window is closed
  };
  frame.srcdoc = buildSlip(order, kind);
  document.body.append(frame);
};
