export const rupees = (amount) => `PKR ${Math.round(amount).toLocaleString('en-US')}`;

// "Birthday Cakes" -> "birthday-cakes"
export const slugify = (text) => String(text || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'cake';

export const productPath = ({ id, name }) => `/product/${slugify(name)}--${encodeURIComponent(id)}`;
export const categoryPath = ({ name }) => `/category/${slugify(name)}`;
export const idInPath = (part) => decodeURIComponent(part).split('--').slice(1).join('--');

// "2026-12-28" -> "Monday, 28 December"
export const longDate = (day) => {
  const date = new Date(`${day}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? String(day || '') : date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
};
