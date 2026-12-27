import { rupees } from '../lib/format';

export const accountLines = (settings) => String(settings?.paymentAccounts || '').split('\n').map((line) => line.trim()).filter(Boolean);

// The same words on every page and in the app
export const Safety = ({ accounts = [] }) => (
  <aside className="message" aria-label="Pay safely">
    <p><strong>We never ask for your OTP or PIN.</strong> {accounts.length > 0 ? 'Pay only to these accounts:' : 'We never send you a payment link in a message.'}</p>
    {accounts.length > 0 && <ul>{accounts.map((line) => <li key={line}>{line}</li>)}</ul>}
  </aside>
);

// What still has to be paid before the bakery starts
const Advance = ({ order, accounts = [] }) => {
  const open = (Number(order.advanceRequired) || 0) - (Number(order.advancePaid) || 0);
  if (open <= 0 || ['cancelled', 'rejected', 'delivered'].includes(order.status)) return null;
  return (
    <section aria-label="Advance">
      <h2>Please pay {rupees(open)} in advance</h2>
      <p>We start when the money has arrived. Write your order number with the payment and send us the transaction ID on WhatsApp. We look into our account ourselves, a screenshot alone is not enough.</p>
      <Safety accounts={accounts} />
    </section>
  );
};
export default Advance;
