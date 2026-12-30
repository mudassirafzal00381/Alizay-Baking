// Addresses from before 30 Dec 2026 ended in --id. src/proxy.js brings them here, and they are
// sent on for good (301) to the short address of the product, also when it has a new name.
import { idInPath, productPath, slugify } from '../../../lib/format';
import { getShop } from '../../../lib/shop';

export const GET = async (request, { params }) => {
  const { item } = await params;
  const { products } = await getShop();
  const product = products.find(({ id }) => id === idInPath(item));
  // Not on the menu any more: the page behind the short address says so
  const path = product ? productPath(product) : `/product/${slugify(item.split('--')[0])}`;
  return new Response(null, { status: 301, headers: { Location: `${path}${new URL(request.url).search}`, 'Cache-Control': 'public, max-age=3600' } });
};
