import { depositOf } from '../../../customer-app/src/utils/pricing.js';
import { rupees } from '../lib/format';

export const accountLines = (settings) => String(settings?.paymentAccounts || '').split('\n').map((line) => line.trim()).filter(Boolean);

// The same words on every page and in the app
export const Safety = ({ accounts = [] }) => (
  <aside className="message" aria-label="Pay safely">
    <p><strong>We never ask for your OTP or PIN.</strong> {accounts.length > 0 ? 'Pay only to these accounts:' : 'We never send you a payment link in a message.'}</p>
    {accounts.length > 0 && <ul>{accounts.map((line) => <li key={line}>{line}</li>)}</ul>}
  </aside>
);

const DEPOSIT = { pending: 'Pending', received: 'Received, we are checking it', confirmed: 'Confirmed' };
// What has to be paid before the bakery starts, and if it has arrived
const Advance = ({ order, accounts = [] }) => {
  const { required, open, balance, status } = depositOf(order);
  if (!status || ['cancelled', 'rejected', 'delivered'].includes(order.status)) return null;
  return (
    <section aria-label="Advance">
      <h2>{status === 'confirmed' ? 'Your advance has arrived' : `Please pay ${rupees(open)} in advance`}</h2>
      <dl className="bill">
        <div><dt>Advance</dt><dd>{rupees(required)}</dd></div>
        <div><dt>Status</dt><dd>{DEPOSIT[status]}</dd></div>
        <div><dt>Balance in cash</dt><dd>{rupees(balance)}</dd></div>
      </dl>
      {status !== 'confirmed' && <><p>We start when the money has arrived. Write your order number with the payment and send us the transaction ID on WhatsApp. We look into our account ourselves, a screenshot alone is not enough.</p>
      {accounts.length === 0 && <p>We tell you our payment account when we confirm your order.</p>}
      <Safety accounts={accounts} /></>}
    </section>
  );
};
export default Advance;
