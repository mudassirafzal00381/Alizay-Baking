import { categoryPath, productPath } from '../lib/format';
import { LANDINGS, landingPath, productsFor, worksFor } from '../lib/occasions';
import { getShop, hasOffers, inCategory } from '../lib/shop';
import { SITE_URL } from '../lib/site';

export const dynamic = 'force-dynamic'; // new products are in it at once

const PAGES = ['/', '/menu', '/offers', '/custom-cake', '/track', '/delivery', '/faq', '/contact', '/about', '/refunds', '/privacy', '/terms', '/delete-account'];

const sitemap = async () => {
  const shop = await getShop();
  const { products, categories, works } = shop;
  // Only the occasions with something to see, like in generateMetadata of the page
  const landings = LANDINGS.filter(({ name }) => productsFor(name, products).length + worksFor(name, works).length > 0).map(({ name }) => landingPath(name));
  return [...PAGES.filter((path) => path !== '/offers' || hasOffers(shop)), ...landings, ...(works.length > 0 ? ['/our-cakes'] : []), ...categories.filter((item) => inCategory(products, item).length > 0).map(categoryPath), ...products.map(productPath)].map((path) => ({ url: `${SITE_URL}${path}` }));
};
export default sitemap;
