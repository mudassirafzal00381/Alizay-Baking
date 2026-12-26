import Image from 'next/image';
import { Mulish, Yeseva_One } from 'next/font/google';
import Note from '../Note';
import { branch, categories, delivery, logo, products, rupees, steps, tiers, truffle } from '../samples';
import css from './a.module.css';

const title = Yeseva_One({ subsets: ['latin'], weight: '400', variable: '--title' });
const text = Mulish({ subsets: ['latin'], variable: '--text' });

const DesignA = () => (
  <div className={`${title.variable} ${text.variable} ${css.page}`}>
    <Note name="Design A: Phool" other="Design B" href="/design/b" />
    <header className={css.top}>
      <a className={css.brand} href="#top"><Image src={logo} alt="" width={52} height={52} /><span>Alizay Baking</span></a>
      <nav><a href="#menu">Menu</a><a href="#custom">Custom cakes</a><a href="#track">Track order</a></nav>
      <button className={css.cart}>Cart (0)</button>
    </header>

    <main id="top">
      <section className={css.hero}>
        <Image className={css.photo} src={truffle} alt="Chocolate cake with pink buttercream roses on a cake stand" sizes="(max-width: 800px) 100vw, 60vw" preload />
        <div className={css.words}>
          <h1>Cakes made at home, for your big day</h1>
          <p>Order online for home delivery or pickup. Pay in cash when you receive it.</p>
          <div className={css.actions}><a className={css.main} href="#menu">See the menu</a><a className={css.second} href="#custom">Design your own</a></div>
        </div>
      </section>

      <section className={css.band}>
        <h2>What are you celebrating?</h2>
        <ul className={css.kinds}>{categories.map(({ name, image }) => <li key={name}><a href="#menu"><Image src={image} alt="" sizes="150px" /><span>{name}</span></a></li>)}</ul>
      </section>

      <section className={css.band} id="menu">
        <h2>From our menu</h2>
        <ul className={css.cards}>
          {products.map((item) => (
            <li key={item.id}>
              <Image src={item.image} alt={item.name} sizes="(max-width: 800px) 50vw, 300px" />
              <h3>{item.name}</h3>
              <p className={css.price}><b>{rupees(item.price)}</b> per {item.unit === 'lb' ? 'pound' : 'piece'} {item.discount > 0 && <s>{rupees(item.fullPrice)}</s>}</p>
              <button disabled={!item.inStock}>{item.inStock ? 'Choose' : 'Sold out'}</button>
            </li>
          ))}
        </ul>
      </section>

      <section className={css.custom} id="custom">
        <Image className={css.branch} src={branch} alt="" sizes="500px" />
        <div className={css.inner}>
          <div><h2>Your own design</h2><p>Send us a picture and the date. We reply with a price before you decide.</p><a className={css.main} href="#custom">Start your cake</a></div>
          <ul>{tiers.map(([name, price]) => <li key={name}><span>{name}</span><b>{rupees(price)} per pound</b></li>)}</ul>
        </div>
      </section>

      <section className={css.band}>
        <h2>How it works</h2>
        <ul className={css.steps}>{steps.map(([name, words]) => <li key={name}><h3>{name}</h3><p>{words}</p></li>)}</ul>
      </section>
    </main>

    <footer className={css.foot} id="track">
      <div><h2>Alizay Baking</h2><p>Delivery {rupees(delivery.base)}, free from {rupees(delivery.freeAbove)}.</p></div>
      <p>Phone, address, timings and food licence number will be here, from your admin settings.</p>
      <a className={css.whatsapp} href="#top">Ask on WhatsApp</a>
    </footer>
  </div>
);
export default DesignA;
