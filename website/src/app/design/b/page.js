import Image from 'next/image';
import { Baloo_2, Hind } from 'next/font/google';
import Note from '../Note';
import { categories, delivery, logo, products, rupees, steps, tiers, wedding } from '../samples';
import css from './b.module.css';

const title = Baloo_2({ subsets: ['latin'], variable: '--title' });
const text = Hind({ subsets: ['latin'], weight: ['400', '600'], variable: '--text' });

const DesignB = () => (
  <div className={`${title.variable} ${text.variable} ${css.page}`}>
    <Note name="Design B: Counter" other="Design A" href="/design/a" />
    <header className={css.top}>
      <a className={css.brand} href="#top"><Image src={logo} alt="" width={48} height={48} /><span>Alizay Baking</span></a>
      <a className={css.track} href="#track">Track order</a>
    </header>

    <main id="top">
      <section className={css.hero}>
        <div>
          <h1>Which cake would you like?</h1>
          <form className={css.search} action="#menu"><label htmlFor="find">Search the menu</label><input id="find" type="search" placeholder="Chocolate, wedding, cupcake" /><button type="button">Search</button></form>
          <p>Delivery {rupees(delivery.base)}, free from {rupees(delivery.freeAbove)}. Pay in cash.</p>
        </div>
        <Image src={wedding} alt="Tiered wedding cake with roses" sizes="(max-width: 800px) 100vw, 480px" preload />
      </section>

      <ul className={css.kinds}>{categories.map(({ name, image }) => <li key={name}><a href="#menu"><Image src={image} alt="" sizes="56px" />{name}</a></li>)}</ul>

      <div className={css.work} id="menu">
        <section>
          <h2>Menu</h2>
          <ul className={css.list}>
            {products.map((item) => (
              <li key={item.id}>
                <Image src={item.image} alt={item.name} sizes="140px" />
                <div>
                  <h3>{item.name}</h3>
                  <p>{item.description}</p>
                  <p className={css.price}><b>{rupees(item.price)}</b> / {item.unit} {item.discount > 0 && <s>{rupees(item.fullPrice)}</s>}</p>
                </div>
                <button disabled={!item.inStock}>{item.inStock ? 'Add' : 'Sold out'}</button>
              </li>
            ))}
          </ul>
        </section>
        <aside>
          <section className={css.custom}>
            <h2>Custom cake</h2>
            <p>Send a picture and the date. We reply with a price first.</p>
            <ul>{tiers.map(([name, price]) => <li key={name}><span>{name}</span><b>{rupees(price)} / lb</b></li>)}</ul>
            <a href="#custom">Ask for a price</a>
          </section>
          <section className={css.steps}><h2>How to order</h2><ul>{steps.map(([name, words]) => <li key={name}><b>{name}.</b> {words}</li>)}</ul></section>
        </aside>
      </div>
    </main>

    <footer className={css.foot} id="track"><p><b>Alizay Baking</b></p><p>Phone, address, timings and food licence number will be here, from your admin settings.</p></footer>
    <div className={css.bar}><a href="#top">WhatsApp</a><button>Cart: 0 items</button></div>
  </div>
);
export default DesignB;
