import { toDate, todayString, toNumber } from './format';
import { sourceLabel } from './orderSource';
import { orderCode, statusLabel } from './orderStatus';

// Text from customers may start with = + - @, which Excel would run as a formula
const cell = (value) => {
  const text = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

const COLUMNS = [
  ['Order', orderCode],
  ['Source', sourceLabel],
  ['Placed', (order) => {
    const date = toDate(order.createdAt);
    return date ? `${todayString(date)} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}` : '';
  }],
  ['Status', (order) => statusLabel(order.status)],
  ['Customer', (order) => order.userName || 'Guest'],
  ['Phone', (order) => order.userPhone || order.shippingAddress?.phone || ''],
  ['Items', (order) => (order.products || order.items || [])
    .map(item => `${item.quantity || 1} x ${item.productName || item.name}${item.customization?.size ? ` (${item.customization.size})` : ''}`).join('; ')],
  ['Type', (order) => (order.fulfillmentType === 'pickup' ? 'Pickup' : 'Delivery')],
  ['Address', (order) => (order.fulfillmentType === 'pickup' ? '' : [order.deliveryAddress, order.deliveryCity].filter(Boolean).join(', '))],
  ['Delivery date', (order) => order.deliveryDate || ''],
  ['Delivery time', (order) => order.deliveryTime || ''],
  ['Delivery fee', (order) => toNumber(order.deliveryFee)],
  ['Total', (order) => toNumber(order.totalAmount)],
  ['Received', (order) => toNumber(order.advancePaid)],
  ['Campaign', (order) => [order.campaign?.source, order.campaign?.medium, order.campaign?.campaign].filter(Boolean).join(' / ')],
];

export const ordersToCsv = (orders) =>
  [COLUMNS.map(([title]) => title), ...orders.map(order => COLUMNS.map(([, read]) => read(order)))]
    .map(row => row.map(cell).join(',')).join('\r\n');

export const downloadCsv = (text, fileName) => {
  // The first character tells Excel that the file contains Urdu and emoji (UTF-8)
  const url = URL.createObjectURL(new Blob([`\uFEFF${text}`], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
