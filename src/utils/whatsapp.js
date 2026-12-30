import { normalizePhone } from '../../customer-app/src/utils/validation.js';
import { depositOf, getItemTotal } from '../../customer-app/src/utils/pricing.js';
import { linePerUnit } from '../../customer-app/src/utils/units.js';
import { toNumber } from './format';
import { getStatusMessage, orderCode } from './orderStatus';

const international = (phone) => { const mobile = normalizePhone(phone); return mobile ? `92${mobile.slice(1)}` : ''; };
export const waLink = (phone, text) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
const rupees = (value) => `PKR ${Math.round(toNumber(value)).toLocaleString('en-US')}`;
const toCollect = (order) => Math.max(0, toNumber(order.totalAmount) - toNumber(order.advancePaid));

// What was ordered and what each price is for, so that a mistake is noticed before baking
const itemList = (order) => (order.products || []).map((line) => {
  const size = line.isCake ? line.weight : '';
  const price = linePerUnit(line) && `${rupees(getItemTotal({ ...line, quantity: 1, sizeMultiplier: 1 }))} ${linePerUnit(line)}`;
  return `\n${line.quantity || 1} x ${line.productName || 'Item'}${size || price ? ` (${[size, price].filter(Boolean).join(', ')})` : ''}`;
}).join('');

// Only with a yes: the customer ticked it at the checkout, asked to be confirmed there, or ordered on WhatsApp in the first place
export const mayWrite = (order) => order.whatsappUpdates === true || order.channel === 'whatsapp' || order.confirmBy === 'whatsapp';

// A ready message for the order as it is now. The bakery reads it and presses Send itself.
export const customerLink = (order, settings) => {
  const phone = international(order.userPhone || order.shippingAddress?.phone);
  if (!phone || !mayWrite(order)) return '';
  const status = order.status || 'placed';
  const news = ['placed', 'awaiting_confirmation', 'waiting_for_approval'].includes(status) ? `We have received your order #${orderCode(order)}.${itemList(order)}` : getStatusMessage(order, status).body;
  const when = [order.deliveryDate, order.deliveryTime].filter(Boolean).join(', ');
  const ask = status === 'awaiting_confirmation' ? `\n${order.fulfillmentType === 'pickup' ? 'Pickup' : 'Delivery'}: ${when}\nTotal: ${rupees(order.totalAmount)}${toNumber(order.advanceRequired) > 0 ? `, advance ${rupees(order.advanceRequired)}` : ''}\nPlease answer YES to confirm this order.` : '';
  // The account is not on the website: this message is where the customer gets it
  const { status: deposit, open } = depositOf(order);
  const accounts = String(settings?.paymentAccounts || '').trim();
  const advance = accounts && deposit === 'pending' && !['cancelled', 'rejected', 'delivered'].includes(status) ? `\nAdvance to pay: ${rupees(open)}\n${accounts}\nWe never ask for your OTP or PIN.` : '';
  const pay = status === 'out_for_delivery' && toCollect(order) > 0 ? ` Please keep ${rupees(toCollect(order))} ready.` : '';
  return waLink(phone, `Assalam o Alaikum ${order.userName || ''},\n${news}${ask}${advance}${pay}\nAlizay Baking`.replace(' ,', ','));
};

// A price for a guest's custom cake: there is no chat, the bakery sends it itself
export const quoteLink = (request, price) => {
  const phone = international(request.userPhone);
  return phone ? waLink(phone, `Assalam o Alaikum ${request.userName || ''},\nabout your custom cake request #${orderCode(request)} for ${request.deliveryDate || ''}${price ? `:\nour price is ${rupees(price)}. Would you like to order it?` : '.'}\nAlizay Baking`.replace(' ,', ',')) : '';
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
