import { toDate, todayString, toNumber } from './format';
import { sourceLabel } from './orderSource';
import { orderCode, statusLabel } from './orderStatus';
import { PAYMENT_STATES, paymentState } from './payment';
import { paymentWay } from './paymentWays';

// Text from customers may start with = + - @, which Excel would run as a formula
const cell = (value) => {
  const text = String(value ?? '');
  const safe = typeof value !== 'number' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

const timeOf = (value) => {
  const date = toDate(value);
  return date ? `${todayString(date)} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}` : '';
};

const COLUMNS = [
  ['Order', orderCode],
  ['Source', sourceLabel],
  ['Placed', (order) => timeOf(order.createdAt)],
  ['Status', (order) => statusLabel(order.status)],
  ['Customer', (order) => order.userName || 'Guest'],
  ['Phone', (order) => order.userPhone || order.shippingAddress?.phone || ''],
  ['Items', (order) => (order.products || order.items || [])
    .map(item => `${item.quantity || 1} x ${item.productName || item.name}${item.customization?.size ? ` (${item.customization.size})` : ''}`).join('; ')],
  ['Type', (order) => (order.fulfillmentType === 'pickup' ? 'Pickup' : 'Delivery')],
  ['Address', (order) => (order.fulfillmentType === 'pickup' ? '' : [order.deliveryAddress, order.landmark, order.deliveryCity].filter(Boolean).join(', '))],
  ['Area', (order) => order.deliveryArea || ''],
  ['Delivery date', (order) => order.deliveryDate || ''],
  ['Delivery time', (order) => order.deliveryTime || ''],
  ['Delivery fee', (order) => toNumber(order.deliveryFee)],
  ['Total', (order) => toNumber(order.totalAmount)],
  ['Payment', (order) => PAYMENT_STATES[paymentState(order)].label],
  ['Received', (order) => toNumber(order.advancePaid)],
  ['Given back', (order) => toNumber(order.refunded)],
  ['Campaign', (order) => [order.campaign?.source, order.campaign?.medium, order.campaign?.campaign].filter(Boolean).join(' / ')],
];

const PAYMENT_COLUMNS = [
  ['Time', (line) => timeOf(line.at)],
  ['Order', (line) => line.orderNumber],
  ['Amount', (line) => (line.removedBy ? 0 : toNumber(line.amount) * (line.type === 'refund' ? -1 : 1))],
  ['How', (line) => paymentWay(line.method)],
  ['Transaction ID', (line) => line.reference],
  ['Confirmed by', (line) => line.byName],
  ['Note', (line) => [line.reason, line.removedBy && `PKR ${toNumber(line.amount)} removed by ${line.removedByName}`].filter(Boolean).join('; ')],
];

const toCsv = (columns, items) => [columns.map(([title]) => title), ...items.map(item => columns.map(([, read]) => read(item)))]
  .map(row => row.map(cell).join(',')).join('\r\n');
export const ordersToCsv = (orders) => toCsv(COLUMNS, orders);
export const paymentsToCsv = (lines) => toCsv(PAYMENT_COLUMNS, lines);

export const downloadCsv = (text, fileName) => {
  // The first character tells Excel that the file contains Urdu and emoji (UTF-8)
  const url = URL.createObjectURL(new Blob([`\uFEFF${text}`], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
