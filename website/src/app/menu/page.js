import Link from 'next/link';
import Products from '../../components/Products';
import Search from '../../components/Search';
import { categoryPath } from '../../lib/format';
import { getShop, inCategory, searchProducts } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const generateMetadata = async ({ searchParams }) => pageInfo({
  title: 'Menu', path: '/menu', description: 'All cakes, cupcakes, cookies and more, with prices in rupees.', index: !(await searchParams).q,
});

const Menu = async ({ searchParams }) => {
  const { q } = await searchParams;
  const wanted = String([q].flat()[0] || '').trim().slice(0, 80);
  const { products, categories } = await getShop();
  const found = searchProducts(products, wanted);
  // Without a search the menu is sorted like the shelves of the shop
  const shelves = categories.map((item) => ({ ...item, found: inCategory(products, item) })).filter((item) => item.found.length > 0);
  const rest = products.filter((item) => !shelves.some((shelf) => shelf.found.includes(item)));
  if (rest.length > 0) shelves.push({ id: 'rest', name: 'More from the bakery', found: rest });
  return (
    <>
      <div className="head">
      <h1>{wanted ? `Results for "${wanted}"` : 'Menu'}</h1>
      <Search value={wanted} key={wanted} />
      {!wanted && categories.length > 0 && <ul className="chips">{categories.map((item) => <li key={item.id}><Link href={categoryPath(item)} prefetch={false}>{item.name}</Link></li>)}</ul>}
      </div>
      <div className="band">
      {!wanted && <div className="shelves">{shelves.map((shelf, index) => <section className={`shelf${shelf.found.length <= 2 ? ' half' : ''}`} key={shelf.id}><h2>{shelf.name}</h2><Products products={shelf.found} eager={index === 0 ? 4 : 0} /></section>)}</div>}
      {wanted && found.length > 0 && <Products products={found} eager={4} />}
      {found.length === 0 && (
        <div className="empty">
          <p>{wanted ? 'Nothing on the menu has these words.' : 'The menu is empty at the moment.'}</p>
          <p>{wanted && <><Link href="/menu">See the whole menu</Link> or </>}<Link href="/custom-cake">describe your own cake</Link></p>
        </div>
      )}
      </div>
    </>
  );
};
export default Menu;
