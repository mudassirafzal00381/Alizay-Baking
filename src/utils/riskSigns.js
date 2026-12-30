import { toNumber } from './format';

// Things to look at before baking. Only a hint for people: nothing is refused or blocked by it.
const phoneOf = (order) => String(order.userPhone || order.shippingAddress?.phone || '').replace(/\D/g, '').replace(/^(0092|92)/, '0').replace(/^3/, '03');
const nameOf = (order) => String(order.userName || '').trim().toLowerCase().replace(/\s+/g, ' ');
const median = (numbers) => [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)];
const FROM_CUSTOMERS = (order) => !order.channel && !order.customOrderId;

export const riskSigns = (order, orders) => {
  const signs = [];
  const phone = phoneOf(order);
  const others = orders.filter((item) => item.id !== order.id);
  const samePerson = others.filter((item) => (phone && phoneOf(item) === phone)
    || (order.userId && !['guest', 'deleted'].includes(order.userId) && item.userId === order.userId));

  if (order.totalMismatch) signs.push('The total does not match the menu prices.');
  const cancelled = samePerson.filter((item) => ['cancelled', 'rejected'].includes(item.status)).length;
  if (cancelled >= 2) signs.push(`${cancelled} earlier orders of this customer were cancelled or rejected.`);
  const names = new Set([order, ...others.filter((item) => phone && phoneOf(item) === phone)].map(nameOf).filter(Boolean));
  if (names.size >= 3) signs.push(`This phone number was used with ${names.size} different names.`);
  const amounts = others.filter((item) => item.status === 'delivered').map((item) => toNumber(item.totalAmount)).filter((amount) => amount > 0);
  if (amounts.length >= 10 && toNumber(order.totalAmount) > 4 * median(amounts)) signs.push('This order is much larger than usual.');
  if (order.confirmBy) {
    if (order.status === 'awaiting_confirmation') signs.push(`Order without a login. The customer asked for a ${order.confirmBy === 'whatsapp' ? 'WhatsApp message' : 'phone call'}. Ask if the order is real, then change the status to "Confirmed".`);
  } else if (FROM_CUSTOMERS(order) && order.phoneVerified === false && !order.phoneCheckedAt && !samePerson.some((item) => item.status === 'delivered')) {
    signs.push('First order, and the phone number is not confirmed. Call before baking.');
  }
  return signs;
};
export const needsCall = (order) => !order.confirmBy && FROM_CUSTOMERS(order) && order.phoneVerified === false && !order.phoneCheckedAt;
