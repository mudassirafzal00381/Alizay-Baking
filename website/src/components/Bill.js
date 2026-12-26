import { rupees } from '../lib/format';

const Bill = ({ bill, pickup }) => (
  <dl className="bill">
    <div><dt>Items</dt><dd>{rupees(bill.subtotal)}</dd></div>
    <div><dt>{pickup ? 'Pickup from the bakery' : 'Delivery'}</dt><dd>{bill.deliveryFee > 0 ? rupees(bill.deliveryFee) : 'Free'}</dd></div>
    <div className="total"><dt>Total to pay in cash</dt><dd>{rupees(bill.total)}</dd></div>
  </dl>
);
export default Bill;
