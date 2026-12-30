import { categoryPath, productPath } from '../lib/format';
import { LANDINGS, landingPath } from '../lib/occasions';
import { getShop, hasOffers, inCategory } from '../lib/shop';
import { SITE_URL } from '../lib/site';

export const dynamic = 'force-dynamic'; // new products are in it at once

const PAGES = ['/', '/menu', '/offers', '/custom-cake', '/track', '/delivery', '/faq', '/contact', '/about', '/refunds', '/privacy', '/terms', '/delete-account'];

const sitemap = async () => {
  const shop = await getShop();
  const { products, categories, works } = shop;
  // For the picture search. The address of a photo has no & in it, which would break the file
  const photos = Object.fromEntries(products.filter((item) => item.hasPhoto).map((item) => [productPath(item), item.photo]));
  // Every occasion: without a cake from the menu the page still has the guide, the times and the custom cake
  const landings = LANDINGS.map(({ name }) => landingPath(name));
  return [...PAGES.filter((path) => path !== '/offers' || hasOffers(shop)), ...landings, ...(works.length > 0 ? ['/our-cakes'] : []), ...categories.filter((item) => inCategory(products, item).length > 0).map(categoryPath), ...products.map(productPath)].map((path) => ({ url: `${SITE_URL}${path}`, ...(photos[path] ? { images: [`${SITE_URL}${photos[path]}`] } : {}) }));
};
export default sitemap;
