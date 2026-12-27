import Link from 'next/link';
import { DELIVERY_CHARGES } from '../../../../customer-app/src/constants/orderConstants.js';
import Facts from '../../components/Facts';
import { faqData } from '../../lib/data';
import { rupees } from '../../lib/format';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Questions and answers', path: '/faq', description: 'How to order, pay, track and cancel, and how early to order a custom cake.' });

// Keep in step with the app's Help Center (customer-app/src/screens/misc/FAQScreen.js)
const QUESTIONS = [
  ['How do I order?', 'Choose something from the menu, put it in the cart and go to checkout. You need a name, a mobile number, a day and a time. An account is not necessary.'],
  ['Why do you send a code to my mobile?', 'The code shows that the number is really yours, so nobody can order in your name and we can call you about the order.'],
  ['How do I order a custom cake?', 'Open "Custom cakes", tell us what you would like and add a picture if you have one. We reply with a price. Nothing is baked before you agree.'],
  ['How early should I order?', 'Things from the menu need a few hours. Custom cakes need at least 24 to 48 hours.'],
  ['What does delivery cost?', `${rupees(DELIVERY_CHARGES.base)}. From ${rupees(DELIVERY_CHARGES.freeAbove)} it is free, and collecting it from the bakery is always free. You see the total before you order.`],
  ['How do I pay?', 'In cash, when you receive your order. For custom cakes and large orders we can ask for a part in advance; you see that before you order.'],
  ['How do I know that a message is really from you?', 'We never ask for your OTP or PIN. Our real numbers and payment accounts are on the Contact page. If somebody asks you to pay to another account, do not pay and tell us.'],
  ['Can I cancel?', 'Yes, until we have confirmed the order. With an account you can do it yourself under "My orders". Otherwise please write to us on WhatsApp.'],
  ['How do I see how far my order is?', 'Open "Track order" and enter your order number and mobile number.'],
];

const Faq = () => (
  <div className="band narrow">
    <Facts data={faqData(QUESTIONS)} />
    <h1>Questions and answers</h1>
    <div className="faq">{QUESTIONS.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
    <p>Something else? <Link href="/contact">Ask us</Link></p>
  </div>
);
export default Faq;
