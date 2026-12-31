import Image from 'next/image';
import Link from 'next/link';
import { placeWords, shopMapLink } from '../../../customer-app/src/utils/shopFacts.js';
import { deliveryWords } from '../../../customer-app/src/utils/shopWords.js';
import { tierUnit } from '../../../customer-app/src/utils/units.js';
import Baker from '../components/Baker';
import CakeDrawing from '../components/CakeDrawing';
import CakeMaker from '../components/CakeMaker';
import Facts from '../components/Facts';
import Products from '../components/Products';
import Reveal from '../components/Reveal';
import Search from '../components/Search';
import Tiles from '../components/Tiles';
import Voices from '../components/Voices';
import Works from '../components/Works';
import { bakeryData, websiteData } from '../lib/data';
import { categoryPath, rupees } from '../lib/format';
import { menuPath } from '../lib/filters';
import { whatsappLink } from '../lib/contact';
import { LANDINGS, landingPath, leadFor, startingPrice } from '../lib/occasions';
import { pageInfo } from '../lib/site';
import { getShop, getVoices, inCategory, shopWindow, toRules, withPhotos } from '../lib/shop';

export const generateMetadata = async () => {
  const { products, settings } = await getShop();
  const price = startingPrice(products);
  const info = pageInfo({ title: `Bakery & Cake Delivery in ${placeWords(settings)}`, path: '/',
    description: `Order cakes online in ${placeWords(settings)}: birthday, wedding, anniversary and custom cakes with home delivery. ${price ? `${price.text}. ` : ''}Pay in cash when you receive it.` });
  return info;
};

const STEPS = [
  ['Choose', 'Pick a cake from the menu, or describe your own.'],
  ['Date and time', 'Home delivery, or collect it from us.'],
  ['We confirm', 'We check every order before baking starts.'],
  ['Pay in cash', 'When you receive your order.'],
];

const Home = async () => {
  const { about, products, categories, occasions, settings, sliders, works } = await getShop();
  const voices = await getVoices();
  const { title: windowTitle, products: best } = shopWindow(products);
  const types = categories.filter((item) => inCategory(products, item).length > 0);
  const weddings = types.find(({ name }) => /wedding/i.test(name));
  const place = placeWords(settings);
  const price = startingPrice(products);
  const lead = leadFor(settings);
  const map = shopMapLink(settings);
  const whatsapp = whatsappLink(settings, 'Assalam o Alaikum, do you deliver to: ');
  const events = works.filter((item) => item.atEvent);
  // The top of the page shows three real cakes; the wall below shows others if there are enough
  const top = works.length >= 3 ? works.slice(0, 3) : [];
  const wall = events.length > 0 ? events : works.length >= 8 ? works.slice(3) : works;
  return (
    <>
      <Facts data={bakeryData(settings, price)} />
      <Facts data={websiteData(settings)} />
      <section className="hero">
        <div className="words">
          <h1>Cakes in {place} for your big day</h1>
          <p>Home delivery, or collect it from us. Pay in cash when you receive it.</p>
          {(price || lead) && <dl className="quick">{price && <div><dt>{price.cake ? 'Cakes' : 'Menu'}</dt><dd>{price.text}</dd></div>}{lead && <div><dt>Order ahead</dt><dd>At least {lead}</dd></div>}</dl>}
          <div className="actions"><Link className="main" href="/menu" prefetch={false}>See the menu</Link><a className="second" href="#cake">Design your own</a></div>
        </div>
        <div className="treats">
          {top.map((item, i) => <span key={item.id}><Image src={item.photo} alt={`${item.title}, made by us`} width={800} height={800} sizes={i === 0 ? '(max-width: 800px) 80vw, 480px' : '(max-width: 800px) 42vw, 250px'} preload={i === 0} loading={i === 0 ? undefined : 'eager'} /></span>)}
          {top.length === 0 && <><span><CakeDrawing sponge="Chocolate" top="Roses" words="Happy Birthday" label="Drawing of a birthday cake with three tiers, pink icing and roses" /></span>
          <span><CakeDrawing tiers={1} colour="Chocolate" top="Cherries" /></span>
          <span><CakeDrawing tiers={2} colour="Blue" /></span></>}
        </div>
      </section>

      <section className="where" aria-label="Delivery area">
        <h2>Cake delivery in {place}</h2>
        <p>We are a home bakery. We bake {LANDINGS.map(({ name, title }, i) => <span key={name}>{i > 0 && (i === LANDINGS.length - 1 ? ' and ' : ', ')}<Link href={landingPath(name)} prefetch={false}>{title.replace(/^(?!Eid)./, (letter) => letter.toLowerCase())}</Link></span>)} to order, and <Link href="/custom-cake" prefetch={false}>custom cakes</Link> in your own design.</p>
        <p>{deliveryWords(settings)} Collecting it is free{settings.address && <>: {map ? <a href={map} target="_blank" rel="noopener noreferrer">{settings.address}</a> : settings.address}</>}.</p>
        <p><Link href="/delivery" prefetch={false}>Areas and charges</Link>{whatsapp && <a href={whatsapp} target="_blank" rel="noopener">Live somewhere else? Ask first</a>}</p>
      </section>

      <section className="band party">
        <h2>What are you celebrating?</h2>
        {occasions.length > 0 && <Tiles items={withPhotos(occasions, products, works).map((item) => ({ ...item, path: landingPath(item.name) || menuPath({ occasion: item.name }) }))} />}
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
          <h2>{windowTitle}</h2>
          <Products products={best} first={best.length >= 5} />
          <Link className="more" href="/menu" prefetch={false}>See all {products.length} products</Link>
        </section>
      )}

      {wall.length > 0 && (
        <section className="band">
          <h2>{events.length > 0 ? 'From real celebrations' : 'Cakes we have made'}</h2>
          <Works works={wall.slice(0, wall.length >= 5 ? 5 : wall.length)} brief />
          <Link className="more" href="/our-cakes" prefetch={false}>See all our cakes</Link>
        </section>
      )}

      <Voices voices={voices} settings={settings} short />

      <Baker about={about} settings={settings} />

      {sliders.length > 0 && (
        <section className="band" aria-label="Pictures from the bakery">
          <ul className="slides" tabIndex={0} aria-label="Offers and news">{sliders.map((item) => <li key={item.id}><Image src={item.photo} alt="" width={900} height={506} sizes="(max-width: 800px) 88vw, 560px" /></li>)}</ul>
        </section>
      )}

      {weddings && (
        <Reveal as="section" className="big-day">
          <div className="cakes">
            <span><Image src="/cakes/mehndi.webp" alt="Mehndi cake with a dholki and a flower garland, made by us" width={640} height={617} sizes="(max-width: 800px) 44vw, 260px" /></span>
            <span><Image src="/cakes/wedding.webp" alt="White cake with a bride and groom, gold pearls and red roses, made by us" width={900} height={928} sizes="(max-width: 800px) 80vw, 480px" /></span>
            {Array.from({ length: 9 }, (_, i) => <i key={i} aria-hidden="true" />)}
          </div>
          <div><h2>Getting married?</h2><p>Tiers, flowers and your colours, baked for your date.</p><Link className="main" href={landingPath('Wedding')}>See wedding cakes</Link></div>
        </Reveal>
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
      </section>
    </>
  );
};
export default Home;
