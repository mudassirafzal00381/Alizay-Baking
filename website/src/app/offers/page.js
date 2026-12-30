import Link from 'next/link';
import Products from '../../components/Products';
import { whatsappLink } from '../../lib/contact';
import { longDate, rupees } from '../../lib/format';
import { getShop, hasOffers, offersOf } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const generateMetadata = async () => pageInfo({ title: 'Offers', path: '/offers', description: 'What costs less at the moment, with dates and terms.', index: hasOffers(await getShop()) });

const Offers = async () => {
  const shop = await getShop();
  const { offers, lower } = offersOf(shop);
  const ask = (title) => whatsappLink(shop.settings, `Assalam o Alaikum, I would like the offer "${title}".`);
  return (
    <>
      <div className="head"><h1>Offers</h1></div>
      <div className="band">
        {offers.length > 0 && (
          <ul className="offers">
            {offers.map(({ title, items, price, from, until, terms }) => (
              <li key={`${title} ${from}`}>
                <h2>{title}</h2>
                <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
                <p className="price"><b>{rupees(price)}</b> for everything together</p>
                <p>From {longDate(from)} to {longDate(until)}</p>
                <p><b>Terms:</b> {terms}</p>
                {ask(title) && <a className="main" href={ask(title)} target="_blank" rel="noopener">Order on WhatsApp</a>}
              </li>
            ))}
          </ul>
        )}
        {lower.length > 0 && <>{offers.length > 0 && <h2>Products with a lower price</h2>}<Products products={lower} eager={4} /></>}
        {offers.length + lower.length === 0 && <div className="empty"><p>There is no offer at the moment.</p><p><Link href="/menu">See the menu</Link></p></div>}
      </div>
    </>
  );
};
export default Offers;
