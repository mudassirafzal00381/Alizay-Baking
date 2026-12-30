import CustomCakeForm from '../../components/CustomCakeForm';
import { customLead } from '../../../../customer-app/src/utils/delivery.js';
import { customWords } from '../../../../customer-app/src/utils/shopWords.js';
import { tierUnit } from '../../../../customer-app/src/utils/units.js';
import { whatsappLink } from '../../lib/contact';
import { rupees } from '../../lib/format';
import { getQuestions, getShop, toRules } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Custom cakes', path: '/custom-cake', description: 'Send a picture, the date and your wishes. You get a price before you decide.' });

const CustomCake = async () => {
  const { categories, settings } = await getShop();
  const questions = await getQuestions(categories.length > 0 ? categories.map(({ name }) => ({ name })) : [{ name: 'Custom Cake' }]);
  return (
    <div className="band narrow">
      <h1>Your own design</h1>
      <p>Tell us what you would like. We reply with a price, and nothing is baked before you agree. {customWords(settings)}</p>
      {settings.tiers.length > 0 && <details className="tiers"><summary>What does it cost?</summary><ul>{settings.tiers.map(({ name, price }) => <li key={name}><span>{name}</span><b>{rupees(price)} {tierUnit(name)}</b></li>)}</ul></details>}
      <CustomCakeForm rules={toRules(settings)} hours={customLead(settings)} questions={questions} whatsapp={whatsappLink(settings, 'Assalam o Alaikum, I would like a custom cake.')} />
    </div>
  );
};
export default CustomCake;
