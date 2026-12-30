import Image from 'next/image';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import ChooseProduct from '../../../components/ChooseProduct';
import CountStep from '../../../components/CountStep';
import Facts from '../../../components/Facts';
import Products, { Price } from '../../../components/Products';
import { productData } from '../../../lib/data';
import { ALLERGY_HINT } from '../../../../../customer-app/src/utils/shopWords.js';
import { perUnit } from '../../../../../customer-app/src/utils/units.js';
import { categoryPath, idInPath, productPath, rupees } from '../../../lib/format';
import { getShop, inCategory, toRules } from '../../../lib/shop';
import { pageInfo } from '../../../lib/site';

const find = async (params) => {
  const { item } = await params;
  const shop = await getShop();
  let id = '';
  try { id = idInPath(item); } catch { notFound(); }
  const product = shop.products.find((one) => one.id === id);
  if (!product) notFound();
  if (`/product/${item}` !== productPath(product)) permanentRedirect(productPath(product)); // renamed in the admin panel
  return { ...shop, product };
};

export const generateMetadata = async ({ params }) => {
  const { product } = await find(params);
  return pageInfo({
    title: product.name, path: productPath(product), image: product.hasPhoto ? product.photo : undefined,
    description: `${product.description ? `${product.description.slice(0, 110)}. ` : ''}${rupees(product.price)} ${perUnit(product)}. Home delivery or pickup.`,
  });
};

const Product = async ({ params }) => {
  const { product, products, categories, settings } = await find(params);
  const { badges, contains, ingredients, lead } = product.facts;
  const category = categories.find((item) => inCategory([product], item).length);
  const others = products.filter((item) => item.id !== product.id && item.inStock && item.category === product.category).slice(0, 4);
  return (
    <>
      <Facts data={productData(product)} />
      <CountStep step="product" />
      <div className="band product">
        <div className="frame"><Image src={product.photo} alt={product.photoAlt} width={1000} height={1000} sizes="(max-width: 800px) 100vw, 45vw" preload /></div>
        <div className="details">
          <p className="path"><Link href="/menu">Menu</Link>{category && <> / <Link href={categoryPath(category)}>{category.name}</Link></>}</p>
          <h1>{product.name}</h1>
          <Price product={product} />
          {badges.length > 0 && <ul className="badges">{badges.map((name) => <li key={name}>{name}</li>)}</ul>}
          {product.description && <p className="about">{product.description}</p>}
          {lead && <p className="help">{lead}</p>}
          <ChooseProduct key={product.id} product={product} rules={toRules(settings)} />
          <section className="good">
            <h2>Good to know</h2>
            {ingredients && <p><b>Ingredients:</b> {ingredients}</p>}
            {contains && <p><b>Contains:</b> {contains}</p>}
            <p className="help">{ALLERGY_HINT}</p>
          </section>
        </div>
      </div>
      {others.length > 0 && <section className="band"><h2>You might also like</h2><Products products={others} /></section>}
    </>
  );
};
export default Product;
