import { rupees } from '../lib/format';

// The last rows of an order: what is already paid and what is left
const Money = ({ order }) => {
  const total = Number(order.isCustomRequest ? order.quotePrice ?? order.totalAmount : order.totalAmount) || 0;
  const paid = Number(order.advancePaid) || 0;
  const back = Number(order.refunded) || 0;
  const cancelled = ['cancelled', 'rejected'].includes(order.status);
  const received = cancelled ? paid + back : paid; // what was given back no longer counts as paid there
  if (total <= 0) return null;
  return (
    <>
      {(paid > 0 || cancelled) && <div><dt>Total</dt><dd>{rupees(total)}</dd></div>}
      {received > 0 && <div><dt>Advance paid</dt><dd>{rupees(received)}</dd></div>}
      {back > 0 && <div><dt>Given back to you</dt><dd>{rupees(back)}</dd></div>}
      {!cancelled && <div className="total"><dt>{order.isCustomRequest ? 'Our price' : 'To pay in cash'}</dt><dd>{rupees(Math.max(0, total - paid))}</dd></div>}
    </>
  );
};
export default Money;
