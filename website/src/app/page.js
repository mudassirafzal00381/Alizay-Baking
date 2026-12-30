import Image from 'next/image';
import Link from 'next/link';
import { deliveryWords } from '../../../customer-app/src/utils/shopWords.js';
import { tierUnit } from '../../../customer-app/src/utils/units.js';
import CakeDrawing from '../components/CakeDrawing';
import CakeMaker from '../components/CakeMaker';
import Facts from '../components/Facts';
import Products from '../components/Products';
import Search from '../components/Search';
import Tiles from '../components/Tiles';
import { bakeryData } from '../lib/data';
import { categoryPath, rupees } from '../lib/format';
import { menuPath } from '../lib/filters';
import { getShop, inCategory, toRules, withPhotos } from '../lib/shop';

export const metadata = { alternates: { canonical: '/' } };

const STEPS = [
  ['Choose', 'Pick a cake from the menu, or describe your own.'],
  ['Date and time', 'Home delivery, or collect it from us.'],
  ['We confirm', 'We check every order before baking starts.'],
  ['Pay in cash', 'When you receive your order.'],
];

const Home = async () => {
  const { products, categories, occasions, settings, sliders } = await getShop();
  // Nothing sold out in the shop window; products with a photo first, then the admin's featured ones
  const shown = [...products].filter((item) => item.inStock).sort((a, b) => b.hasPhoto - a.hasPhoto || b.featured - a.featured);
  const types = categories.filter((item) => inCategory(products, item).length > 0);
  const best = shown.slice(0, shown.length >= 9 ? 9 : shown.length >= 5 ? 5 : 4); // these numbers fill the rows
  const weddings = types.find(({ name }) => /wedding/i.test(name));
  return (
    <>
      <Facts data={bakeryData(settings)} />
      <section className="hero">
        <div className="words">
          <h1>Cakes made for your big day</h1>
          <p>Order online for home delivery or pickup. Pay in cash when you receive it.</p>
          <div className="actions"><Link className="main" href="/menu">See the menu</Link><Link className="second" href="#cake">Design your own</Link></div>
        </div>
        <div className="treats">
          <span><CakeDrawing sponge="Chocolate" top="Roses" words="Happy Birthday" label="Drawing of a birthday cake with three tiers, pink icing and roses" /></span>
          <span><CakeDrawing tiers={1} colour="Chocolate" top="Cherries" /></span>
          <span><CakeDrawing tiers={2} colour="Blue" /></span>
        </div>
      </section>

      <section className="band party">
        <h2>What are you celebrating?</h2>
        {occasions.length > 0 && <Tiles items={withPhotos(occasions, products).map((item) => ({ ...item, path: menuPath({ occasion: item.name }) }))} />}
        <Search />
      </section>

      {types.length > 0 && (
        <section className="band types">
          <h2>Or choose by type</h2>
          <ul>{types.map((item) => <li key={item.id}><Link href={categoryPath(item)} prefetch={false}><b>{item.name}</b> {inCategory(products, item).length} to choose from</Link></li>)}</ul>
        </section>
      )}

      {best.length > 0 && (
        <section className="band">
          <h2>From our menu</h2>
          <Products products={best} first={best.length >= 5} />
          <Link className="more" href="/menu">See all {products.length} products</Link>
        </section>
      )}

      {sliders.length > 0 && (
        <section className="band" aria-label="Pictures from the bakery">
          <ul className="slides" tabIndex={0} aria-label="Offers and news">{sliders.map((item) => <li key={item.id}><Image src={item.photo} alt="" width={900} height={506} sizes="(max-width: 800px) 88vw, 560px" /></li>)}</ul>
        </section>
      )}

      {weddings && (
        <section className="big-day">
          <CakeDrawing colour="White" top="Roses" label="Drawing of a white wedding cake with three tiers and roses on top" />
          <div><h2>Getting married?</h2><p>Tiers, flowers and your colours, baked for your date.</p><Link className="main" href={categoryPath(weddings)}>See wedding cakes</Link></div>
        </section>
      )}

      <section className="band sky" id="cake">
        <h2>Write a name on it</h2>
        <p>Put a cake together and send it to us. We reply with a price before you decide.</p>
        <CakeMaker rules={toRules(settings)} />
        {settings.tiers.length > 0 && <ul className="prices">{settings.tiers.map(({ name, price }) => <li key={name}><span>{name}</span><b>{rupees(price)} {tierUnit(name)}</b></li>)}</ul>}
      </section>

      <section className="band">
        <h2>How it works</h2>
        <ol className="steps">{STEPS.map(([name, words]) => <li key={name}><h3>{name}</h3><p>{words}</p></li>)}</ol>
        <p className="note">{deliveryWords(settings)} <Link href="/delivery">Where we deliver</Link></p>
      </section>
    </>
  );
};
export default Home;
