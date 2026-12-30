import { rupees } from '../lib/format';

const Bill = ({ bill, pickup, advance = 0, when = '' }) => (
  <dl className="bill">
    {when && <div><dt>{pickup ? 'You collect it' : 'Date and time'}</dt><dd>{when}</dd></div>}
    <div><dt>Items</dt><dd>{rupees(bill.subtotal)}</dd></div>
    <div><dt>{bill.wayMissing ? 'Delivery or pickup' : pickup ? 'Pickup from the bakery' : 'Delivery'}</dt><dd>{bill.wayMissing ? 'Not chosen yet' : bill.areaMissing ? 'Depends on your area' : bill.deliveryFee > 0 ? rupees(bill.deliveryFee) : 'Free'}</dd></div>
    <div className="total"><dt>{bill.areaMissing || bill.wayMissing ? 'Total without delivery' : advance > 0 ? 'Total' : 'Total to pay in cash'}</dt><dd>{rupees(bill.total)}</dd></div>
    {advance > 0 && <><div><dt>Advance to pay now ({Math.round((advance / bill.total) * 100)}%)</dt><dd>{rupees(advance)}</dd></div><div><dt>Balance in cash</dt><dd>{rupees(bill.total - advance)}</dd></div></>}
  </dl>
);
export default Bill;
