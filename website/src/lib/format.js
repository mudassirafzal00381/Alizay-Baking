import { slugify } from '../../../customer-app/src/utils/links.js';

export const rupees = (amount) => `PKR ${Math.round(amount).toLocaleString('en-US')}`;

// The app opens the same addresses
export { idInPath, productPath, slugify } from '../../../customer-app/src/utils/links.js';
export const categoryPath = ({ name }) => `/category/${slugify(name)}`;

// "2026-12-28" -> "Monday, 28 December"
export const longDate = (day) => {
  const date = new Date(`${day}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? String(day || '') : date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
};
