import { categoryPath, productPath } from '../lib/format';
import { getShop, hasOffers, inCategory } from '../lib/shop';
import { SITE_URL } from '../lib/site';

export const dynamic = 'force-dynamic'; // new products are in it at once

const PAGES = ['/', '/menu', '/offers', '/custom-cake', '/track', '/delivery', '/faq', '/contact', '/about', '/refunds', '/privacy', '/terms', '/delete-account'];

const sitemap = async () => {
  const shop = await getShop();
  const { products, categories } = shop;
  return [...PAGES.filter((path) => path !== '/offers' || hasOffers(shop)), ...categories.filter((item) => inCategory(products, item).length > 0).map(categoryPath), ...products.map(productPath)].map((path) => ({ url: `${SITE_URL}${path}` }));
};
export default sitemap;
