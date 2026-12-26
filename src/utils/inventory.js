// Quantities are text such as "10 kg"; older items can be plain numbers
const UNITS = {
  kg: ['g', 1000], kgs: ['g', 1000], g: ['g', 1], gm: ['g', 1], grams: ['g', 1],
  l: ['ml', 1000], liter: ['ml', 1000], liters: ['ml', 1000], litre: ['ml', 1000], litres: ['ml', 1000], ml: ['ml', 1],
};

export const parseQuantity = (value) => {
  const match = /^\s*(\d+(?:\.\d+)?|\.\d+)\s*(.*)$/.exec(String(value ?? '').replace(/,/g, ''));
  if (!match) return null;
  return { amount: Number(match[1]), unit: match[2].trim() };
};

// "500 g" is less than "2 kg": compare in the same unit when both units are known
export const isLow = ({ quantity, threshold }) => {
  const current = parseQuantity(quantity) || { amount: 0, unit: '' };
  const limit = parseQuantity(threshold) || { amount: 0, unit: '' };
  const a = UNITS[current.unit.toLowerCase()];
  const b = UNITS[limit.unit.toLowerCase()];
  if (a && b && a[0] === b[0]) return current.amount * a[1] < limit.amount * b[1];
  return current.amount < limit.amount;
};

// Add or take away stock, never below zero
export const changeQuantity = (value, delta) => {
  const { amount, unit } = parseQuantity(value) || { amount: 0, unit: '' };
  const next = Math.max(0, Math.round((amount + delta) * 1000) / 1000); // no 0.30000000000000004
  return unit ? `${next} ${unit}` : `${next}`;
};

// Check the form and prepare the values to save
export const checkItem = (form) => {
  const text = (key) => String(form[key] ?? '').trim();
  if (!text('item')) return { problem: 'Please enter an ingredient name.' };
  if (!parseQuantity(text('quantity'))) return { problem: 'The quantity must start with a number, for example "10 kg".' };
  if (!parseQuantity(text('threshold'))) return { problem: 'The threshold must start with a number, for example "2 kg".' };
  return { data: { ...form, item: text('item'), quantity: text('quantity'), threshold: text('threshold') } };
};
