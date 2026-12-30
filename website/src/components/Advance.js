import { depositOf } from '../../../customer-app/src/utils/pricing.js';
import { ACCOUNT_WORDS, FRAUD_WORDS } from '../../../customer-app/src/utils/shopFacts.js';
import { rupees } from '../lib/format';

const DEPOSIT = { pending: 'Pending', received: 'Received, we are checking it', confirmed: 'Confirmed' };
// What has to be paid before the bakery starts, and if it has arrived
const Advance = ({ order }) => {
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
      <p>{ACCOUNT_WORDS}</p>
      <aside className="message" aria-label="Pay safely"><p>{FRAUD_WORDS}</p></aside></>}
    </section>
  );
};
export default Advance;
