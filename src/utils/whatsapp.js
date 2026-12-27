import { normalizePhone } from '../../customer-app/src/utils/validation.js';
import { toNumber } from './format';
import { getStatusMessage, orderCode } from './orderStatus';

const international = (phone) => { const mobile = normalizePhone(phone); return mobile ? `92${mobile.slice(1)}` : ''; };
export const waLink = (phone, text) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
const rupees = (value) => `PKR ${Math.round(toNumber(value)).toLocaleString('en-US')}`;
const toCollect = (order) => Math.max(0, toNumber(order.totalAmount) - toNumber(order.advancePaid));

// Only with a yes: the customer ticked it at the checkout, or ordered on WhatsApp in the first place
export const mayWrite = (order) => order.whatsappUpdates === true || order.channel === 'whatsapp';

// A ready message for the order as it is now. The bakery reads it and presses Send itself.
export const customerLink = (order) => {
  const phone = international(order.userPhone || order.shippingAddress?.phone);
  if (!phone || !mayWrite(order)) return '';
  const status = order.status || 'placed';
  const news = ['placed', 'waiting_for_approval'].includes(status) ? `We have received your order #${orderCode(order)}.` : getStatusMessage(order, status).body;
  const pay = status === 'out_for_delivery' && toCollect(order) > 0 ? ` Please keep ${rupees(toCollect(order))} ready.` : '';
  return waLink(phone, `Assalam o Alaikum ${order.userName || ''},\n${news}${pay}\nAlizay Baking`.replace(' ,', ','));
};

// Everything the rider needs, without a receiver: WhatsApp asks whom to send it to
export const riderLink = (order) => {
  if (order.fulfillmentType === 'pickup' || !order.deliveryAddress) return '';
  return waLink('', [
    `Order #${orderCode(order)}`, `${order.deliveryDate || ''} ${order.deliveryTime || ''}`.trim(),
    [order.userName, order.userPhone].filter(Boolean).join(', '),
    [order.deliveryAddress, order.deliveryArea, order.deliveryCity].filter(Boolean).join(', '),
    order.landmark && `Landmark: ${order.landmark}`, order.mapLink, order.specialInstructions && `Note: ${order.specialInstructions}`,
    `To collect: ${rupees(toCollect(order))}`,
  ].filter(Boolean).join('\n'));
};
