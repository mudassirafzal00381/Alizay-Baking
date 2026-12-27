import { rupees } from '../lib/format';

const Bill = ({ bill, pickup, advance = 0 }) => (
  <dl className="bill">
    <div><dt>Items</dt><dd>{rupees(bill.subtotal)}</dd></div>
    <div><dt>{pickup ? 'Pickup from the bakery' : 'Delivery'}</dt><dd>{bill.areaMissing ? 'Depends on your area' : bill.deliveryFee > 0 ? rupees(bill.deliveryFee) : 'Free'}</dd></div>
    <div className="total"><dt>{bill.areaMissing ? 'Total without delivery' : advance > 0 ? 'Total' : 'Total to pay in cash'}</dt><dd>{rupees(bill.total)}</dd></div>
    {advance > 0 && <><div><dt>To pay in advance</dt><dd>{rupees(advance)}</dd></div><div><dt>Rest in cash</dt><dd>{rupees(bill.total - advance)}</dd></div></>}
  </dl>
);
export default Bill;
