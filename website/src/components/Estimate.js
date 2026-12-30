import { estimateFor } from '../../../customer-app/src/utils/cakePlan.js';
import { feeFor } from '../../../customer-app/src/utils/delivery.js';
import { rupees } from '../lib/format';

export const ESTIMATE_NOTE = 'Estimate - final price confirmed before baking';
const both = (low, high) => (low === high ? rupees(low) : `${rupees(low)} to ${high.toLocaleString('en-US')}`);
export const tiersText = (count) => `${count} ${count === 1 ? 'tier' : 'tiers'}`;

// { cake, delivery, total } as text, or null while the bakery shows no estimate
export const estimateText = (rules, { pounds, tiers, finish, way, area }) => {
  const cake = estimateFor(rules, { pounds, tiers, finish });
  if (!cake) return null;
  const fee = way ? feeFor(rules, cake.low, way, area) : 0;
  return { cake: both(cake.low, cake.high), delivery: way !== 'delivery' ? '' : fee > 0 ? `With ${rupees(fee)} for delivery.` : 'Delivery is free.', total: both(cake.low + fee, cake.high + fee) };
};

const Estimate = ({ rules, plan, finish, way, area }) => {
  const text = estimateText(rules, { ...plan, finish, way, area });
  const { from, to } = plan.serves;
  return (
    <div className="estimate" role="status">
      <p><b>{plan.pounds} lb in {tiersText(plan.tiers)}</b>, enough for {from === to ? to : `${from} to ${to}`} people</p>
      {text ? <><p className="sum"><b>{text.total}</b></p><p>{ESTIMATE_NOTE}. {text.delivery || (way ? 'Collecting it is free.' : 'Without delivery.')}</p></>
        : <p>We send you the price before anything is baked.</p>}
    </div>
  );
};
export default Estimate;
