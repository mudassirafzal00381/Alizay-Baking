import Link from 'next/link';
import { notFound } from 'next/navigation';
import Products from '../../../components/Products';
import { categoryPath, slugify } from '../../../lib/format';
import { getShop, inCategory } from '../../../lib/shop';
import { pageInfo } from '../../../lib/site';

const find = async (params) => {
  const { name } = await params;
  const shop = await getShop();
  const category = shop.categories.find((item) => slugify(item.name) === name);
  if (!category) notFound();
  return { ...shop, category, found: inCategory(shop.products, category) };
};

export const generateMetadata = async ({ params }) => {
  const { category, found } = await find(params);
  return pageInfo({ title: category.name, path: categoryPath(category), description: `${category.name} from Alizay Baking: ${found.length} to choose from. Home delivery or pickup, pay in cash.`, image: category.photo, index: found.length > 0 });
};

const Category = async ({ params }) => {
  const { category, categories, found } = await find(params);
  return (
    <>
      <div className="head">
      <p className="path"><Link href="/menu">Menu</Link></p>
      <h1>{category.name}</h1>
      <ul className="chips">{categories.map((item) => <li key={item.id}><Link href={categoryPath(item)} prefetch={false} aria-current={item.id === category.id ? 'page' : undefined}>{item.name}</Link></li>)}</ul>
      </div>
      <div className="band">
      {found.length > 0 ? <Products products={found} eager={4} /> : <div className="empty"><p>There is nothing in this category right now.</p><p><Link href="/custom-cake">Describe what you would like</Link></p></div>}
      </div>
    </>
  );
};
export default Category;
