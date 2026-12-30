import Link from 'next/link';
import { areasOf } from '../../../../customer-app/src/utils/delivery.js';
import { oneFee } from '../../../../customer-app/src/utils/pricing.js';
import { areaNames, daysWords, FACTS, leadWords, openingTimes, OUTSIDE, placeWords, shopMapLink, slotTimes, VENUE, whereWords } from '../../../../customer-app/src/utils/shopFacts.js';
import { areaPrice, deliveryWords } from '../../../../customer-app/src/utils/shopWords.js';
import Table from '../../components/Table';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const generateMetadata = async () => { const { settings } = await getShop(); return pageInfo({ title: `Cake Delivery in ${placeWords(settings)}: Charges`, path: '/delivery', description: `${deliveryWords(settings)} See where we deliver, the times, and how early to order your cake.` }); };

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const Delivery = async () => {
  const { settings } = await getShop();
  const zones = areasOf(settings);
  const places = zones.length > 0 ? zones : [{ name: areaNames(settings).join(', ') || `${FACTS.area}, everywhere`, ...oneFee(settings) }];
  const times = slotTimes(settings);
  const map = shopMapLink(settings);
  return (
    <div className="band narrow words-page">
      <h1>Delivery areas and charges</h1>
      <Table label="Delivery charges" head={['Where', 'Charge', 'Minimum order', 'Time']} rows={[
        ...places.map((place) => [place.name, capital(areaPrice(place)), 'None', times]),
        ['You collect it from the bakery', 'Free', 'None', times],
      ]} />
      <p>You see the total with delivery before you order.</p>
      <section><h2>Where we deliver</h2><p>{whereWords(settings)}</p><p>{OUTSIDE} <Link href="/contact">Contact</Link></p></section>
      <section><h2>When</h2><p>{leadWords(settings)}</p><p>{daysWords(settings)} You choose the day and the time at checkout. Traffic or rain can make us late.</p></section>
      {settings.address && <section><h2>Collect it yourself</h2><p>{settings.address}{map && <> <a href={map} target="_blank" rel="noopener noreferrer">Open in Google Maps</a></>}</p>{openingTimes(settings) && <p>We are open {openingTimes(settings)}. Please come at the time you chose, with your order number.</p>}</section>}
      <section><h2>Wedding halls and venues</h2><p>{VENUE}</p></section>
    </div>
  );
};
export default Delivery;
