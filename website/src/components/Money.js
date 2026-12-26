import { rupees } from '../lib/format';

// The last rows of an order: what is already paid and what is left
const Money = ({ order }) => {
  const total = Number(order.isCustomRequest ? order.quotePrice ?? order.totalAmount : order.totalAmount) || 0;
  const paid = Number(order.advancePaid) || 0;
  if (total <= 0) return null;
  return (
    <>
      {paid > 0 && <><div><dt>Total</dt><dd>{rupees(total)}</dd></div><div><dt>Advance paid</dt><dd>{rupees(paid)}</dd></div></>}
      <div className="total"><dt>{order.isCustomRequest ? 'Our price' : 'To pay in cash'}</dt><dd>{rupees(Math.max(0, total - paid))}</dd></div>
    </>
  );
};
export default Money;
