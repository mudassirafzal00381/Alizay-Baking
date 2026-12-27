import { customWords, deliveryWords } from '../../../../customer-app/src/utils/shopWords.js';
import Words from '../../components/Words';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Terms', path: '/terms', description: 'The rules for orders from Alizay Baking.' });

// The same rules as in the app (customer-app/src/screens/misc/TermsScreen.js)
const Terms = async () => {
  const { settings } = await getShop();
  return (
  <Words title="Terms" updated="27 December 2026" parts={[
    ['Orders', 'Your order is agreed when its status changes to "Confirmed". Before that we can still say no, for example when we cannot make it in time.'],
    ['Prices', 'All prices are in Pakistani rupees. You see the total with delivery before you order. If a price changes while you are ordering, we show you the new total first.'],
    ['Custom cakes', `${customWords(settings)} Every cake is made by hand, so it can look a little different from your picture. Changes are possible until 12 hours before the delivery time.`],
    ['Delivery', `${deliveryWords(settings)} We do our best to arrive at the time you chose. Traffic or weather can make us late.`],
    ['Payment', 'You pay in cash when you receive or collect your order. For custom cakes and large orders we can ask for a part in advance. You see the amount before you agree. Pay it only to the accounts on our Contact page.'],
    ['Cancelling and problems', 'See "Refund and cancellation".'],
    ['Your account', 'Keep your password to yourself, and give us an address and mobile number that are right. Orders in another person\'s name are not allowed.'],
    ['Reviews, messages and pictures', 'Reviews must be true and about your own order. Not allowed: insults, threats, hatred, sexual or violent content, adverts, private details of other people, and pictures that you may not use. We remove what breaks these rules and can block the account behind it.'],
  ]} />
  );
};
export default Terms;
