import Link from 'next/link';
import { ALLERGY_HINT, customWords, deliveryWords } from '../../../../customer-app/src/utils/shopWords.js';
import { daysAhead } from '../../../../customer-app/src/utils/delivery.js';
import Facts from '../../components/Facts';
import { faqData } from '../../lib/data';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Questions and answers', path: '/faq', description: 'How to order, pay, track and cancel, and how early to order a custom cake.' });

// Keep in step with the app's Help Center (customer-app/src/screens/misc/FAQScreen.js)
const questionsFor = (settings) => [
  ['How do I order?', 'Choose something from the menu, put it in the cart and go to checkout. You need a name, a mobile number, a day and a time. An account is not necessary.'],
  ['I have no account. How do you confirm my order?', 'You choose a phone call or WhatsApp at checkout. Your order waits as "Awaiting confirmation" until we have reached you, and we start only after that. With a login you can skip this.'],
  ['How do I order a custom cake?', 'Open "Custom cakes", tell us what you would like and add a picture if you have one. We reply with a price. Nothing is baked before you agree.'],
  ['How early should I order?', `Every product shows until when you can order it for the next free day. You can order normal items up to ${daysAhead(settings, [])} days ahead, and custom and wedding cakes up to ${daysAhead(settings, [{ custom: true }])} days ahead. ${customWords(settings)}`],
  ['What does delivery cost?', `${deliveryWords(settings)} Collecting it from the bakery is always free. You see the total before you order.`],
  ['What is in it? I have an allergy.', `The ingredients and allergens we know of are on the page of the product. ${ALLERGY_HINT}`],
  ['How do I pay?', 'In cash, when you receive your order. For custom cakes and large orders we can ask for a part in advance; you see that before you order.'],
  ['How do I know that a message is really from you?', 'We never ask for your OTP or PIN. Our real numbers and payment accounts are on the Contact page. If somebody asks you to pay to another account, do not pay and tell us.'],
  ['Can I cancel?', 'Yes, until we have confirmed the order. With an account you can do it yourself under "My orders". Otherwise please write to us on WhatsApp.'],
  ['How do I see how far my order is?', 'Open "Track order" and enter your order number and mobile number.'],
];

const Faq = async () => {
  const questions = questionsFor((await getShop()).settings);
  return (
  <div className="band narrow">
    <Facts data={faqData(questions)} />
    <h1>Questions and answers</h1>
    <div className="faq">{questions.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
    <p>Something else? <Link href="/contact">Ask us</Link></p>
  </div>
  );
};
export default Faq;
