// Turn any saved value into a safe number (missing or bad values become 0)
export const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

// Read a price typed by the admin: whole rupees above zero, otherwise null
export const parsePrice = (value) => {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const price = Math.round(Number(value));
  return Number.isFinite(price) && price > 0 ? price : null;
};

// Dates are saved as Firestore timestamps, plain dates or text
export const toDate = (value) => {
  if (!value) return null;
  let date;
  if (typeof value.toDate === 'function') date = value.toDate();
  else if (typeof value.seconds === 'number') date = new Date(value.seconds * 1000);
  else date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const formatDay = (value, fallback = 'N/A') => toDate(value)?.toLocaleDateString() || fallback;

// Today as YYYY-MM-DD in local time (toISOString would give the UTC day)
export const todayString = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

// Cakes are priced per pound; cupcakes ("cup cake" too) are priced per item
export const isCake = (category) => {
  const name = String(category || '').toLowerCase();
  return name.includes('cake') && !name.includes('cup');
};

// Same rule as the customer app: products without a stock value are available
export const isInStock = (product) => {
  if (!product || product.isAvailable === false) return false;
  if (product.stock === undefined || product.stock === null || product.stock === '') return true;
  return Number(product.stock) > 0;
};

export const sameText = (a, b) =>
  String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
