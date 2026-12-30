import Link from 'next/link';
import { sharedQuestions } from '../../../../customer-app/src/utils/shopFacts.js';
import Facts from '../../components/Facts';
import { faqData } from '../../lib/data';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Cake Orders: Questions and Answers', path: '/faq', description: 'Ordering a cake in Muzaffargarh: how early to order, how much cake you need, delivery, payment, eggless cakes, changes and cancelling.' });

// Only how this website works. Every other answer is shared with the app: shopFacts.js
const questionsFor = (settings) => [
  ['How do I order?', 'Choose something from the menu, put it in the cart and go to checkout. You need a name, a mobile number, a day and a time. An account is not necessary.'],
  ['I have no account. How do you confirm my order?', 'You choose a phone call or WhatsApp at checkout. Your order waits as "Awaiting confirmation" until we have reached you, and we start only after that.'],
  ['How do I order a custom cake?', 'Open "Custom cakes", tell us what you would like and add a picture if you have one. We reply with a price. Nothing is baked before you agree.'],
  ...sharedQuestions(settings).map(({ q, a }) => [q, a]),
  ['How do I cancel, or see how far my order is?', 'To cancel in time: with an account open "My orders" and press "Cancel order", without one write to us on WhatsApp. To see how far it is, open "Track order" and enter your order number and mobile number.'],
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
