// Three different things about a product: its type (`category`: Cakes, Cookies...), the occasions
// it suits (`occasions`, more than one is fine) and its flavours (`flavours`).
// Products saved before Phase 4 have one `occasion` as text; it still counts.

// The order in which customers see them. An emoji is only used for the small buttons in the app.
export const OCCASIONS = [['Birthday', '🎉'], ['Wedding', '💍'], ['Engagement', '💖'], ['Anniversary', '🌹'], ['Baby Shower', '🍼'], ['Eid', '🌙'], ['Corporate', '💼'], ['Kids', '🧸']];

const clean = (value) => String(value ?? '').trim();
export const sameName = (a, b) => clean(a).toLowerCase() === clean(b).toLowerCase();
// ' Birthday ', 'birthday', '' -> 'Birthday'
export const uniqueNames = (list) => (Array.isArray(list) ? list : []).map(clean).filter((name, i, all) => name && all.findIndex((other) => sameName(other, name)) === i);

export const occasionsOf = (product) => uniqueNames(Array.isArray(product?.occasions) ? product.occasions : [product?.occasion]);
export const flavoursOf = (product) => uniqueNames(product?.flavours);

// The occasions for customers: only those the bakery has switched on (`saved`, the page Occasions
// in the admin panel) and that have a product. "custom_builder" is a button, not an occasion.
export const shownOccasions = (products, saved = []) => {
  const known = OCCASIONS.map(([name]) => name);
  const on = saved.filter((item) => clean(item?.label) && item.category !== 'custom_builder' && (item.status === 'Active' || !item.status)).map((item) => clean(item.label));
  const names = uniqueNames(saved.length > 0 ? on : [...known, ...products.flatMap(occasionsOf)]);
  const place = (name) => { const found = known.findIndex((other) => sameName(other, name)); return found < 0 ? known.length : found; };
  return names.filter((name) => products.some((item) => occasionsOf(item).some((one) => sameName(one, name)))).sort((a, b) => place(a) - place(b));
};

// For the app: products whose occasions were chosen are found by them alone. An older product
// also counts when its name, text or category speaks of the occasion.
export const fitsOccasion = (product, label) => {
  if (occasionsOf(product).some((name) => sameName(name, label))) return true;
  if (Array.isArray(product?.occasions)) return false;
  const word = clean(label).toLowerCase().replace('cakes', '').replace('cake', '').trim();
  return Boolean(word) && [product?.name, product?.description, product?.category].some((text) => clean(text).toLowerCase().includes(word));
};
