import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { placeWords } from '../../../../../customer-app/src/utils/shopFacts.js';
import { deliveryWords } from '../../../../../customer-app/src/utils/shopWords.js';
import Facts from '../../../components/Facts';
import Products from '../../../components/Products';
import { pathData } from '../../../lib/data';
import { categoryPath } from '../../../lib/format';
import { startingPrice } from '../../../lib/occasions';
import { findCategory, getShop, inCategory } from '../../../lib/shop';
import { pageInfo } from '../../../lib/site';

const titleOf = ({ name }) => name.charAt(0).toUpperCase() + name.slice(1);

const find = async (params) => {
  const { name } = await params;
  const shop = await getShop();
  const { category, moved } = findCategory(shop.categories, name);
  if (!category) notFound();
  if (moved) permanentRedirect(categoryPath(category));
  return { ...shop, category, found: inCategory(shop.products, category) };
};

export const generateMetadata = async ({ params }) => {
  const { category, found, settings } = await find(params);
  return pageInfo({ title: `${titleOf(category)} in ${placeWords(settings)}`, path: categoryPath(category), description: `${category.name} from Alizay Baking: ${found.length} to choose from${startingPrice(found) ? `, ${startingPrice(found).text.replace('From', 'from')}` : ''}. Home delivery in ${placeWords(settings)} or pickup, pay in cash.`, image: category.photo, index: found.length > 0 });
};

const Category = async ({ params }) => {
  const { category, categories, found, settings } = await find(params);
  const price = startingPrice(found);
  return (
    <>
      <Facts data={pathData([['Menu', '/menu'], [category.name, categoryPath(category)]])} />
      <div className="head">
      <p className="path"><Link href="/menu">Menu</Link></p>
      <h1>{titleOf(category)} in {placeWords(settings)}</h1>
      {found.length > 0 && <p>{found.length} to choose from{price && `, ${price.text.toLowerCase().replace('pkr', 'PKR')}`}. {deliveryWords(settings)}</p>}
      <ul className="chips">{categories.map((item) => <li key={item.id}><Link href={categoryPath(item)} prefetch={false} aria-current={item.id === category.id ? 'page' : undefined}>{item.name}</Link></li>)}</ul>
      </div>
      <div className="band">
      <h2 className="unseen">Products</h2>
      {found.length > 0 ? <Products products={found} eager={4} /> : <div className="empty"><p>There is nothing in this category right now.</p><p><Link href="/custom-cake">Describe what you would like</Link></p></div>}
      </div>
    </>
  );
};
export default Category;
