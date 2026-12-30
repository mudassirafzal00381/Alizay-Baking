import Image from 'next/image';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import ChooseProduct from '../../../components/ChooseProduct';
import CountStep from '../../../components/CountStep';
import Facts from '../../../components/Facts';
import GoodToKnow from '../../../components/GoodToKnow';
import Products, { Price } from '../../../components/Products';
import Reviews from '../../../components/Reviews';
import { pathData, productData } from '../../../lib/data';
import { isCake } from '../../../../../customer-app/src/utils/pricing.js';
import { placeWords } from '../../../../../customer-app/src/utils/shopFacts.js';
import { perUnit } from '../../../../../customer-app/src/utils/units.js';
import { whatsappLink } from '../../../lib/contact';
import { categoryPath, findBySlug, productPath, rupees } from '../../../lib/format';
import { getReviews, getShop, inCategory, relatedTo, toRules } from '../../../lib/shop';
import { pageInfo } from '../../../lib/site';

const find = async (params) => {
  const { item } = await params;
  const shop = await getShop();
  const { product, moved } = findBySlug(shop.products, item);
  if (!product) notFound();
  if (moved) permanentRedirect(productPath(product)); // renamed in the admin panel
  return { ...shop, product };
};

export const generateMetadata = async ({ params }) => {
  const { product, settings } = await find(params);
  const place = placeWords(settings);
  return pageInfo({
    title: `${product.name} Price in ${place}`, path: productPath(product), image: product.hasPhoto ? product.photo : undefined,
    description: `${product.description ? `${product.description.slice(0, 110)}. ` : ''}${rupees(product.price)} ${perUnit(product)}. Home delivery in ${place} or pickup.`,
  });
};

const Product = async ({ params }) => {
  const { product, products, categories, settings } = await find(params);
  const { badges, lead } = product.facts;
  const reviews = product.rating.count > 0 ? await getReviews(product.id) : [];
  const category = categories.find((item) => inCategory([product], item).length);
  const whatsapp = whatsappLink(settings, `Assalam o Alaikum, I have a question about ${product.name}: `);
  const others = relatedTo(product, products);
  return (
    <>
      <Facts data={productData(product, reviews)} />
      <Facts data={pathData([['Menu', '/menu'], ...(category ? [[category.name, categoryPath(category)]] : []), [product.name, productPath(product)]])} />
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
          {whatsapp && <p><a className="ask" href={whatsapp} target="_blank" rel="noopener">Ask about it on WhatsApp</a></p>}
          <GoodToKnow product={product} settings={settings} />
        </div>
      </div>
      <Reviews reviews={reviews} rating={product.rating} />
      {others.length > 0 && <section className="band"><h2>{isCake(product.category) ? 'Related cakes' : 'You might also like'}</h2><Products products={others} /></section>}
    </>
  );
};
export default Product;
