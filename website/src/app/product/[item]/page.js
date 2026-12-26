import Image from 'next/image';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import ChooseProduct from '../../../components/ChooseProduct';
import Facts from '../../../components/Facts';
import Products, { Price } from '../../../components/Products';
import { productData } from '../../../lib/data';
import { categoryPath, idInPath, productPath, rupees } from '../../../lib/format';
import { getShop, inCategory } from '../../../lib/shop';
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
    title: product.name, path: productPath(product), image: product.photo,
    description: `${product.description ? `${product.description.slice(0, 110)}. ` : ''}${rupees(product.price)} per ${product.unit === 'lb' ? 'pound' : 'piece'}. Home delivery or pickup.`,
  });
};

const Product = async ({ params }) => {
  const { product, products, categories } = await find(params);
  const category = categories.find((item) => inCategory([product], item).length);
  const others = products.filter((item) => item.id !== product.id && item.inStock && item.category === product.category).slice(0, 4);
  return (
    <>
      <Facts data={productData(product)} />
      <div className="band product">
        <Image src={product.photo} alt={product.name} width={900} height={1125} sizes="(max-width: 800px) 100vw, 45vw" preload />
        <div>
          <p className="path"><Link href="/menu">Menu</Link>{category && <> / <Link href={categoryPath(category)}>{category.name}</Link></>}</p>
          <h1>{product.name}</h1>
          <Price product={product} />
          {product.description && <p className="about">{product.description}</p>}
          <ChooseProduct key={product.id} product={product} />
        </div>
      </div>
      {others.length > 0 && <section className="band"><h2>You might also like</h2><Products products={others} /></section>}
    </>
  );
};
export default Product;
