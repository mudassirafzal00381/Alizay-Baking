import Link from 'next/link';
import { DELIVERY_CHARGES } from '../../../../customer-app/src/constants/orderConstants.js';
import { areasOf, daysAhead, slotsOf } from '../../../../customer-app/src/utils/delivery.js';
import { deliveryWords } from '../../../../customer-app/src/utils/shopWords.js';
import { deliveryAreas, openingTimes } from '../../lib/contact';
import { rupees } from '../../lib/format';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const generateMetadata = async () => pageInfo({ title: 'Delivery areas and charges', path: '/delivery', description: `${deliveryWords((await getShop()).settings)} See where we deliver.` });

const Delivery = async () => {
  const { settings } = await getShop();
  const zones = areasOf(settings);
  const slots = slotsOf(settings);
  const areas = deliveryAreas(settings);
  const times = openingTimes(settings);
  return (
    <div className="band narrow words-page">
      <h1>Delivery areas and charges</h1>
      <dl className="bill">
        {zones.length > 0
          ? zones.map(({ name, fee, freeAbove }) => <div key={name}><dt>{name}</dt><dd>{fee === 0 ? 'Free' : rupees(fee)}{fee > 0 && freeAbove > 0 && <small> free from {rupees(freeAbove)}</small>}</dd></div>)
          : <><div><dt>Orders below {rupees(DELIVERY_CHARGES.freeAbove)}</dt><dd>{rupees(DELIVERY_CHARGES.base)}</dd></div><div><dt>Orders from {rupees(DELIVERY_CHARGES.freeAbove)}</dt><dd>Free</dd></div></>}
        <div><dt>You collect it from the bakery</dt><dd>Free</dd></div>
      </dl>
      <h2>Where we deliver</h2>
      {zones.length > 0 ? <p>We deliver to the areas above. Yours is not here? <Link href="/contact">Please ask us first.</Link></p> : areas.length > 0 ? <><ul className="areas">{areas.map((area) => <li key={area}>{area}</li>)}</ul><p>Your area is not here? <Link href="/contact">Please ask us first.</Link></p></> : <p>We deliver within the city. Not sure if we reach you? <Link href="/contact">Please ask us first.</Link></p>}
      <h2>When</h2>
      {slots.length > 0 && <ul className="areas">{slots.map(({ id, label }) => <li key={id}>{label}</li>)}</ul>}
      <p>You choose the day and the {slots.length > 0 ? 'time' : 'hour'} at checkout, up to {daysAhead(settings, [])} days ahead, and up to {daysAhead(settings, [{ custom: true }])} days for custom and wedding cakes.{times && ` We are open ${times}.`} Traffic or rain can make us late.</p>
    </div>
  );
};
export default Delivery;
