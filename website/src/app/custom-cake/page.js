import Image from 'next/image';
import Link from 'next/link';
import CustomCakeForm from '../../components/CustomCakeForm';
import { depositWords, placeWords, replyTimes } from '../../../../customer-app/src/utils/shopFacts.js';
import { customWords } from '../../../../customer-app/src/utils/shopWords.js';
import { tierUnit } from '../../../../customer-app/src/utils/units.js';
import { whatsappLink } from '../../lib/contact';
import { rupees } from '../../lib/format';
import { getQuestions, getShopNow, toRules } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const generateMetadata = async () => { const place = placeWords((await getShopNow()).settings); return pageInfo({ title: `Custom Cakes in ${place}: Your Own Design`, path: '/custom-cake', description: `Your own cake design in ${place}: send a picture, the date and your wishes. You get a price before you decide.` }); };

const CustomCake = async () => {
  const { products, categories, occasions, settings, works } = await getShopNow();
  const questions = await getQuestions(categories.length > 0 ? categories.map(({ name }) => ({ name })) : [{ name: 'Custom Cake' }]);
  // Only what the owner has marked as really made here, and only a promise the owner has entered
  const examples = [...works.map(({ id, title, photo }) => ({ id: `work-${id}`, name: title, photo, photoAlt: `${title}, made by us` })), ...products.filter((item) => item.ownWork)].slice(0, 6);
  const within = Number(settings.replyWithin);
  const reply = within > 0 ? `We reply within ${within} ${within === 1 ? 'hour' : 'hours'}, from ${replyTimes(settings)}.` : '';
  const contact = String(settings.eventContact || '').trim();
  return (
    <div className={examples.length > 0 ? 'band narrow with-examples' : 'band narrow'}>
      <h1>Your own design</h1>
      <div className="main-part">
        <p>Tell us what you would like. We reply with a price, and nothing is baked before you agree. {customWords(settings)}</p>
        {reply && <p>{reply}</p>}
        {contact && <p>Your contact for weddings and events: <b>{contact}</b></p>}
        {settings.tiers.length > 0 && <details className="tiers"><summary>What does it cost?</summary><ul>{settings.tiers.map(({ name, price }) => <li key={name}><span>{name}</span><b>{rupees(price)} {tierUnit(name)}</b></li>)}</ul></details>}
        <CustomCakeForm rules={toRules(settings)} occasions={occasions} questions={questions} whatsapp={whatsappLink(settings)} deposit={depositWords(settings)} reply={reply} />
      </div>
      {examples.length > 0 && (
        <aside className="examples">
          <h2>Cakes we have made</h2>
          <ul>{examples.map((item) => <li key={item.id}><Image src={item.photo} alt={item.photoAlt} width={320} height={320} sizes="(max-width: 1000px) 45vw, 170px" /><span>{item.name}</span></li>)}</ul>
          {works.length > 0 && <Link className="more" href="/our-cakes">See all our cakes</Link>}
        </aside>
      )}
    </div>
  );
};
export default CustomCake;
