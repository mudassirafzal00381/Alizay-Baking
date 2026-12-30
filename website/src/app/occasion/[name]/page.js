import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { placeWords, VENUE } from '../../../../../customer-app/src/utils/shopFacts.js';
import CakeDrawing from '../../../components/CakeDrawing';
import Facts from '../../../components/Facts';
import Products from '../../../components/Products';
import StartCake from '../../../components/StartCake';
import Voices from '../../../components/Voices';
import Works from '../../../components/Works';
import { whatsappLink } from '../../../lib/contact';
import { pathData } from '../../../lib/data';
import { menuPath } from '../../../lib/filters';
import { LANDINGS, landingPath, leadWordsFor, perPound, productsFor, questionsAbout, servingsGuide, startingPrice, worksFor } from '../../../lib/occasions';
import { getShop, getVoices } from '../../../lib/shop';
import { pageInfo } from '../../../lib/site';

const find = async (params) => {
  const { name } = await params;
  const landing = LANDINGS.find(({ slug }) => slug === name);
  if (!landing) notFound();
  const shop = await getShop();
  const products = productsFor(landing.name, shop.products);
  return { ...shop, landing, products, works: worksFor(landing.name, shop.works), price: startingPrice(products), place: placeWords(shop.settings), lead: leadWordsFor(landing.name, shop.settings) };
};

export const generateMetadata = async ({ params }) => {
  const { landing, works, price, place, lead } = await find(params);
  return pageInfo({ title: `${landing.title} in ${place}`, path: landingPath(landing.name), image: works[0]?.photo,
    description: `${landing.title} with home delivery in ${place}. ${price ? `${price.text}. ` : ''}Order at least ${lead.short} ahead.` });
};

const Occasion = async ({ params }) => {
  const { landing, products, works, price, place, lead, settings } = await find(params);
  const voices = await getVoices(landing.name);
  const whatsapp = whatsappLink(settings, `Assalam o Alaikum, I would like ${landing.one}. Date: `);
  const guide = servingsGuide(settings, landing.pounds);
  const wedding = landing.slug === 'wedding';
  return (
    <>
      <Facts data={pathData([['Home', '/'], [landing.title, landingPath(landing.name)]])} />
      <div className="head occasion">
        <div className="words">
          <h1>{landing.title} in {place}</h1>
          <p>{landing.words}</p>
          <dl className="quick">
            {price && <div><dt>{price.cake ? 'Cakes' : 'Price'}</dt><dd>{price.text}</dd></div>}
            <div><dt>Order ahead</dt><dd>At least {lead.short}</dd></div>
            <div><dt>One pound</dt><dd>For {perPound(settings)} people</dd></div>
          </dl>
          <div className="actions">
            <StartCake occasion={landing.name}>Order {landing.one}</StartCake>
            {whatsapp && <a className="second" href={whatsapp} target="_blank" rel="noopener">Ask on WhatsApp</a>}
          </div>
        </div>
        {works.length > 0 ? <Image className="own" src={works[0].photo} alt={`${works[0].title}, made by us`} width={800} height={800} sizes="(max-width: 800px) 240px, 340px" preload /> : <CakeDrawing {...landing.drawing} />}
      </div>

      {works.length > 0 && <section className="band"><h2>{landing.title} we have made</h2><Works works={works.slice(0, 6)} /><Link className="more" href="/our-cakes">See all our cakes</Link></section>}

      {products.length > 0 && (
        <section className="band">
          <h2>Ready to order from the menu</h2>
          <Products products={products.slice(0, 8)} />
          {products.length > 8 && <Link className="more" href={menuPath({ occasion: landing.name })}>See all {products.length} for {landing.name}</Link>}
        </section>
      )}

      <section className="band sky guide">
        <h2>How much cake do you need?</h2>
        <ul>{guide.map(({ pounds, people, tiers }) => <li key={pounds}><b>{pounds} lb</b>{people}{tiers > 1 && <span>usually {tiers} tiers</span>}</li>)}</ul>
        <p>One pound is enough for {perPound(settings)} people. Enter your number of guests in the custom cake form, and it suggests the weight.</p>
      </section>

      <section className="band">
        <h2>When to order</h2>
        <p className="long">{lead.long}</p>
        {wedding && <p className="long">{VENUE.replace(/^Yes, we/, 'We')}</p>}
      </section>

      <Voices voices={voices} settings={settings} />

      <section className="band narrow asks">
        <h2>Questions about {landing.title.toLowerCase().replace(/^eid/, 'Eid')}</h2>
        <div>{questionsAbout(landing, settings).map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
        <p><Link href="/faq">All questions and answers</Link></p>
      </section>
    </>
  );
};
export default Occasion;
