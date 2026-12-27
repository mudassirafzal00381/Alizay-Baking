import Words from '../../components/Words';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Refund and cancellation', path: '/refunds', description: 'Until when you can cancel, and what to do when something is wrong with your order.' });

// Keep in step with the terms in the app (customer-app/src/screens/misc/TermsScreen.js)
const Refunds = () => (
  <Words title="Refund and cancellation" updated="27 December 2026" parts={[
    ['Cancelling', 'You can cancel until we have confirmed the order. With an account: open "My orders", choose the order and press "Cancel order". Without an account: write to us on WhatsApp with your order number.', 'After we have confirmed it, we buy fresh ingredients and start baking for you. From then on the order is final.'],
    ['Changing a custom cake', 'Please tell us at least 12 hours before the delivery time. After that the design can no longer be changed.'],
    ['When something is wrong', 'Baked goods are fresh, so we do not take them back. If your order is damaged, wrong or not good, please contact us within 2 hours after you received it and send a picture. We look at every case and find a solution with you.'],
    ['Money', 'You pay in cash when you receive the order. If you have paid an advance and cancel in time, or if we cannot make your order, you get the advance back.'],
  ]} />
);
export default Refunds;
