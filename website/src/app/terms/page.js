import Link from 'next/link';
import { ACCOUNT_WORDS, CANCEL_WORDS, CASH_WORDS, CHANGE_WORDS, daysWords, DEPOSIT_BACK, depositWords, leadWords, OUTSIDE, POLICY_DATE, whereWords } from '../../../../customer-app/src/utils/shopFacts.js';
import { deliveryWords } from '../../../../customer-app/src/utils/shopWords.js';
import Words from '../../components/Words';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Terms', path: '/terms', description: 'The rules for orders from Alizay Baking.' });

// The sentences about time, delivery and money are shared with the app: shopFacts.js
const Terms = async () => {
  const { settings } = await getShop();
  const deposit = depositWords(settings);
  return (
  <Words title="Terms" from={POLICY_DATE} orders parts={[
    ['Orders', 'Your order is agreed when its status changes to "Confirmed". Before that we can still say no, for example when we cannot make it in time.'],
    ['When you can order', `${leadWords(settings)} ${daysWords(settings)}`],
    ['Prices', 'All prices are in Pakistani rupees. You see the total with delivery before you order. If a price changes while you are ordering, we show you the new total first.'],
    ['Custom cakes', 'We reply with a price, and nothing is baked before you agree. Every cake is made by hand, so it can look a little different from your picture.'],
    ['Delivery', `${deliveryWords(settings)} ${whereWords(settings)} ${OUTSIDE}`, 'We do our best to arrive at the time you chose. Traffic or weather can make us late.'],
    ['Payment', [CASH_WORDS, deposit && 'With an advance you pay the rest in cash.'].filter(Boolean).join(' '), ...(deposit ? [deposit, ACCOUNT_WORDS] : [])],
    ['Cancelling and changes', CANCEL_WORDS, CHANGE_WORDS, ...(deposit ? [DEPOSIT_BACK] : []), <Link key="more" href="/refunds">Refund and cancellation</Link>],
    ['Your account', 'Keep your password to yourself, and give us an address and mobile number that are right. Orders in another person\'s name are not allowed.'],
    ['Reviews, messages and pictures', 'Reviews must be true and about your own order. Not allowed: insults, threats, hatred, sexual or violent content, adverts, private details of other people, and pictures that you may not use. We remove what breaks these rules and can block the account behind it.'],
  ]} />
  );
};
export default Terms;
