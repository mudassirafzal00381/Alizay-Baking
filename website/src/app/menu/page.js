import Link from 'next/link';
import { placeWords } from '../../../../customer-app/src/utils/shopFacts.js';
import MenuFinder from '../../components/MenuFinder';
import Products from '../../components/Products';
import { activeChips, filterList, findProducts, formList, menuPath, readFilters, sortChoices } from '../../lib/filters';
import { categoryPath } from '../../lib/format';
import { getShop, inCategory } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

const find = async (searchParams) => {
  const shop = await getShop();
  const types = shop.categories.filter((item) => inCategory(shop.products, item).length > 0);
  const list = filterList({ ...shop, categories: types });
  const filters = readFilters(await searchParams, list);
  const { q, occasion, type } = filters;
  return { ...shop, types, list, filters, title: q ? `Results for "${q}"` : occasion && type ? `${occasion}: ${type}` : occasion || type || 'Menu' };
};

export const generateMetadata = async ({ searchParams }) => {
  const { filters, title, settings } = await find(searchParams);
  return pageInfo({ title: title === 'Menu' ? `Cake Menu and Prices in ${placeWords(settings)}` : title, path: '/menu', description: `All cakes, cupcakes, cookies and more, with prices in rupees. Home delivery in ${placeWords(settings)} or pickup.`, index: Object.keys(filters).length === 0 });
};

const Menu = async ({ searchParams }) => {
  const { products, types, list, filters, title } = await find(searchParams);
  const filtered = Object.keys(filters).length > 0;
  const found = findProducts(products, filters, list);
  const chips = activeChips(filters, list);
  // Without a search the menu is sorted like the shelves of the shop
  const shelves = types.map((item) => ({ ...item, found: inCategory(products, item) }));
  const rest = products.filter((item) => !shelves.some((shelf) => shelf.found.includes(item)));
  if (rest.length > 0) shelves.push({ id: 'rest', name: 'More from the bakery', found: rest });
  return (
    <>
      <div className="head">
        <h1>{title}</h1>
        <MenuFinder key={menuPath(filters)} filters={filters} list={formList(list)} sorts={sortChoices} count={Object.keys(filters).filter((key) => key !== 'q').length} />
        {!filtered && types.length > 0 && <ul className="chips">{types.map((item) => <li key={item.id}><Link href={categoryPath(item)} prefetch={false}>{item.name}</Link></li>)}</ul>}
      </div>
      <div className="band">
        <div className="chosen">
          <p role="status">{found.length} {found.length === 1 ? 'product' : 'products'}</p>
          {chips.length > 0 && (
            <ul className="chips" aria-label="Your filters">
              {chips.map(({ key, label, path }) => <li key={key}><Link href={path} prefetch={false} aria-label={`Remove ${label}`}>{label} <span aria-hidden="true">&times;</span></Link></li>)}
              <li><Link className="clear" href="/menu" prefetch={false}>Clear all</Link></li>
            </ul>
          )}
        </div>
        {!filtered && <div className="shelves">{shelves.map((shelf, index) => <section className={`shelf${shelf.found.length <= 2 ? ' half' : ''}`} key={shelf.id}><h2>{shelf.name}</h2><Products products={shelf.found} eager={index === 0 ? 4 : 0} /></section>)}</div>}
        {filtered && found.length > 0 && <Products products={found} eager={4} />}
        {found.length === 0 && (
          <div className="empty">
            <p>{filtered ? 'Nothing on the menu fits all of this.' : 'The menu is empty at the moment.'}</p>
            <p>{filtered && <>{chips.length > 1 && 'Remove one of your filters above, '}<Link href="/menu">see the whole menu</Link> or </>}<Link href="/custom-cake">describe your own cake</Link></p>
          </div>
        )}
      </div>
    </>
  );
};
export default Menu;
