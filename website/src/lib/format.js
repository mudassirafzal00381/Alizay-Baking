import { slugify } from '../../../customer-app/src/utils/links.js';

export const rupees = (amount) => `PKR ${Math.round(amount).toLocaleString('en-US')}`;

// The app opens the same addresses
export { findBySlug, idInPath, productPath, slugify, withSlugs } from '../../../customer-app/src/utils/links.js';
export const categoryPath = ({ name }) => `/category/${slugify(name)}`;

// The message for WhatsApp, with what was ordered and what each price is for. `order` adds when,
// where and how much; never the address, which the bakery has with the order number.
export const orderQuestion = (number, items, order) => [
  order?.status === 'awaiting_confirmation' ? `Assalam o Alaikum, please confirm my order ${number}:` : `Assalam o Alaikum, about my order ${number}:`,
  ...items.map(({ quantity, name, details }) => `${quantity} x ${name}${details ? ` (${details})` : ''}`),
  ...(order ? [
    `${order.type === 'pickup' ? 'Pickup' : 'Delivery'}: ${longDate(order.date)}, ${order.time}`,
    `Total: ${rupees(order.totalAmount)}`,
    ...(order.advanceRequired > 0 ? [`Advance: ${rupees(order.advanceRequired)}, balance: ${rupees(order.totalAmount - order.advanceRequired)}`] : []),
  ] : []), '',
].join('\n');

// "2026-12-28" -> "Monday, 28 December"
export const longDate = (day) => {
  const date = new Date(`${day}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? String(day || '') : date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
};
// "2026-12-28" -> "28 December 2026", '' when there is no day
export const longDay = (day) => { const date = new Date(`${day}T12:00:00Z`); return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); };
// "2026-12" -> "December 2026"
export const monthName = (month) => new Date(`${month}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
