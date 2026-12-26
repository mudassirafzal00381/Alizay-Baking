import Link from 'next/link';
import { DELIVERY_CHARGES } from '../../../../customer-app/src/constants/orderConstants.js';
import { deliveryAreas, openingTimes } from '../../lib/contact';
import { rupees } from '../../lib/format';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Delivery areas and charges', path: '/delivery', description: `Delivery is ${rupees(DELIVERY_CHARGES.base)}, free from ${rupees(DELIVERY_CHARGES.freeAbove)}. See where we deliver.` });

const Delivery = async () => {
  const { settings } = await getShop();
  const areas = deliveryAreas(settings);
  const times = openingTimes(settings);
  return (
    <div className="band narrow words-page">
      <h1>Delivery areas and charges</h1>
      <dl className="bill">
        <div><dt>Orders below {rupees(DELIVERY_CHARGES.freeAbove)}</dt><dd>{rupees(DELIVERY_CHARGES.base)}</dd></div>
        <div><dt>Orders from {rupees(DELIVERY_CHARGES.freeAbove)}</dt><dd>Free</dd></div>
        <div><dt>You collect it from the bakery</dt><dd>Free</dd></div>
      </dl>
      <h2>Where we deliver</h2>
      {areas.length > 0 ? <><ul className="areas">{areas.map((area) => <li key={area}>{area}</li>)}</ul><p>Your area is not here? <Link href="/contact">Please ask us first.</Link></p></> : <p>We deliver within the city. Not sure if we reach you? <Link href="/contact">Please ask us first.</Link></p>}
      <h2>When</h2>
      <p>You choose the day and the hour at checkout, up to 7 days ahead.{times && ` We are open ${times}.`} Traffic or rain can make us late.</p>
    </div>
  );
};
export default Delivery;
