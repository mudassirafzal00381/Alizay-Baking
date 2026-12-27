import Image from 'next/image';
import Link from 'next/link';
import donuts from '../../../customer-app/assets/products/pink_donut.png';
import cupcakes from '../../../customer-app/assets/products/rose_velvet_cupcake.png';
import truffle from '../../../customer-app/assets/products/chocolate_truffle.png';
import wedding from '../../../customer-app/assets/products/royal_wedding_cake.png';
import { deliveryWords } from '../../../customer-app/src/utils/shopWords.js';
import CakeMaker from '../components/CakeMaker';
import Categories from '../components/Categories';
import Facts from '../components/Facts';
import Products from '../components/Products';
import Search from '../components/Search';
import { bakeryData } from '../lib/data';
import { categoryPath, rupees } from '../lib/format';
import { getShop } from '../lib/shop';

export const metadata = { alternates: { canonical: '/' } };

const STEPS = [
  ['Choose', 'Pick a cake from the menu, or describe your own.'],
  ['Date and time', 'Home delivery, or collect it from us.'],
  ['We confirm', 'We check every order before baking starts.'],
  ['Pay in cash', 'When you receive your order.'],
];

const Home = async () => {
  const { products, categories, settings, sliders } = await getShop();
  // The admin's featured products first, and nothing sold out in the shop window
  const shown = [...products].filter((item) => item.inStock).sort((a, b) => b.featured - a.featured);
  const best = shown.slice(0, shown.length >= 9 ? 9 : shown.length >= 5 ? 5 : 4); // these numbers fill the rows
  const weddings = categories.find(({ name }) => /wedding/i.test(name));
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
          <span><Image src={truffle} alt="Chocolate cake with pink buttercream roses on a cake stand" sizes="(max-width: 800px) 75vw, 42vw" preload /></span>
          <span><Image src={cupcakes} alt="" sizes="(max-width: 800px) 36vw, 20vw" /></span>
          <span><Image src={donuts} alt="" sizes="(max-width: 800px) 30vw, 17vw" /></span>
        </div>
      </section>

      <section className="band party">
        <h2>What are you celebrating?</h2>
        {categories.length > 0 && <Categories categories={categories} />}
        <Search />
      </section>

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
          <Image src={wedding} alt="Tall white wedding cake with pink roses down one side" sizes="100vw" />
          <div><h2>Getting married?</h2><p>Tiers, flowers and your colours, baked for your date.</p><Link className="main" href={categoryPath(weddings)}>See wedding cakes</Link></div>
        </section>
      )}

      <section className="band sky" id="cake">
        <h2>Write a name on it</h2>
        <p>Put a cake together and send it to us. We reply with a price before you decide.</p>
        <CakeMaker />
        {settings.tiers.length > 0 && <ul className="prices">{settings.tiers.map(({ name, price }) => <li key={name}><span>{name}</span><b>{rupees(price)} per pound</b></li>)}</ul>}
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
