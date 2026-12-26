// Web addresses of the shop. The website uses the same ones, so a shared link opens the app
// when it is installed and the website when it is not.

// The website's address, e.g. https://example.com; empty until the bakery has a domain
export const SITE_URL = String(process.env.EXPO_PUBLIC_SITE_URL || '').replace(/\/+$/, '');

// "Birthday Cakes" -> "birthday-cakes"
export const slugify = (text) => String(text || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'cake';
export const productPath = ({ id, name }) => `/product/${slugify(name)}--${encodeURIComponent(id)}`;
export const idInPath = (part) => {
  try {
    return decodeURIComponent(part).split('--').slice(1).join('--');
  } catch {
    return ''; // a link that was cut off
  }
};
