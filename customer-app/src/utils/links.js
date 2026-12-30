// Web addresses of the shop. The website uses the same ones, so a shared link opens the app
// when it is installed and the website when it is not.

// The website's address, e.g. https://example.com; empty until the bakery has a domain
export const SITE_URL = String(process.env.EXPO_PUBLIC_SITE_URL || '').replace(/\/+$/, '');

// "Birthday Cakes" -> "birthday-cakes"
export const slugify = (text) => String(text || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'cake';
// The website gives every product a short address (`withSlugs`); without one the id is at the end.
export const productPath = ({ id, name, slug }) => `/product/${slug || `${slugify(name)}--${encodeURIComponent(id)}`}`;
// { slug } for every product: its name. Of two with the same name the older one keeps it.
export const withSlugs = (products) => {
  const taken = new Set();
  const slugs = new Map([...products].sort((a, b) => String(a.createTime || '').localeCompare(String(b.createTime || '')) || (a.id < b.id ? -1 : 1)).map((product) => {
    const name = slugify(product.name);
    const slug = [name, `${name}-${slugify(product.id).slice(0, 6)}`, `${name}-${slugify(product.id)}`].find((one) => !taken.has(one));
    taken.add(slug);
    return [product.id, slug];
  }));
  return products.map((product) => ({ ...product, slug: slugs.get(product.id) }));
};
// `moved`: the product had this name before (`earlierNames`, kept by the admin panel)
export const findBySlug = (products, slug) => {
  const now = products.find((product) => product.slug === slug);
  return now ? { product: now, moved: false } : { product: products.find((product) => (product.earlierNames || []).some((name) => slugify(name) === slug)), moved: true };
};
export const idInPath = (part) => {
  try {
    return decodeURIComponent(part).split('--').slice(1).join('--');
  } catch {
    return ''; // a link that was cut off
  }
};
