import Image from 'next/image';
import Link from 'next/link';
import branch from '../../../customer-app/assets/branch.png';
import truffle from '../../../customer-app/assets/products/chocolate_truffle.png';
import { DELIVERY_CHARGES } from '../../../customer-app/src/constants/orderConstants.js';
import Categories from '../components/Categories';
import Facts from '../components/Facts';
import Products from '../components/Products';
import Search from '../components/Search';
import { bakeryData } from '../lib/data';
import { rupees } from '../lib/format';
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
  const shown = [...products].filter((item) => item.inStock).sort((a, b) => b.featured - a.featured).slice(0, 8);
  return (
    <>
      <Facts data={bakeryData(settings)} />
      <section className="hero">
        <Image className="photo" src={truffle} alt="Chocolate cake with pink buttercream roses on a cake stand" sizes="(max-width: 800px) 100vw, 60vw" preload />
        <div className="words">
          <h1>Cakes made for your big day</h1>
          <p>Order online for home delivery or pickup. Pay in cash when you receive it.</p>
          <Search />
          <div className="actions"><Link className="main" href="/menu">See the menu</Link><Link className="second" href="/custom-cake">Design your own</Link></div>
        </div>
      </section>

      {categories.length > 0 && <section className="band"><h2>What are you celebrating?</h2><Categories categories={categories} /></section>}

      {shown.length > 0 && (
        <section className="band">
          <h2>From our menu</h2>
          <Products products={shown} />
          <Link className="more" href="/menu">See all {products.length} products</Link>
        </section>
      )}

      {sliders.length > 0 && (
        <section className="band" aria-label="Pictures from the bakery">
          <ul className="slides" tabIndex={0}>{sliders.map((item) => <li key={item.id}><Image src={item.photo} alt="" width={900} height={506} sizes="(max-width: 800px) 88vw, 560px" /></li>)}</ul>
        </section>
      )}

      <section className="custom">
        <Image className="branch" src={branch} alt="" sizes="(max-width: 800px) 230px, 420px" />
        <div className="inner">
          <div><h2>Your own design</h2><p>Send us a picture and the date. We reply with a price before you decide.</p><Link className="main" href="/custom-cake">Start your cake</Link></div>
          {settings.tiers.length > 0 && <ul>{settings.tiers.map(({ name, price }) => <li key={name}><span>{name}</span><b>{rupees(price)} per pound</b></li>)}</ul>}
        </div>
      </section>

      <section className="band">
        <h2>How it works</h2>
        <ol className="steps">{STEPS.map(([name, words]) => <li key={name}><h3>{name}</h3><p>{words}</p></li>)}</ol>
        <p className="note">Delivery {rupees(DELIVERY_CHARGES.base)}, free from {rupees(DELIVERY_CHARGES.freeAbove)}. <Link href="/delivery">Where we deliver</Link></p>
      </section>
    </>
  );
};
export default Home;
