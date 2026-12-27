import Link from 'next/link';
import { ALLERGY_HINT, customWords, deliveryWords } from '../../../../customer-app/src/utils/shopWords.js';
import Facts from '../../components/Facts';
import { faqData } from '../../lib/data';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Questions and answers', path: '/faq', description: 'How to order, pay, track and cancel, and how early to order a custom cake.' });

// Keep in step with the app's Help Center (customer-app/src/screens/misc/FAQScreen.js)
const questionsFor = (settings) => [
  ['How do I order?', 'Choose something from the menu, put it in the cart and go to checkout. You need a name, a mobile number, a day and a time. An account is not necessary.'],
  ['Why do you send a code to my mobile?', 'The code shows that the number is really yours, so nobody can order in your name and we can call you about the order.'],
  ['How do I order a custom cake?', 'Open "Custom cakes", tell us what you would like and add a picture if you have one. We reply with a price. Nothing is baked before you agree.'],
  ['How early should I order?', `Things from the menu need a few hours, some need longer: you see it with the product. ${customWords(settings)}`],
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
