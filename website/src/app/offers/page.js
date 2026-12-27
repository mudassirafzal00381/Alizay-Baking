import Link from 'next/link';
import Products from '../../components/Products';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Offers', path: '/offers', description: 'Products with a lower price at the moment, and free delivery.' });

const Offers = async () => {
  const { products } = await getShop();
  const lower = products.filter((item) => item.discount > 0).sort((a, b) => b.discount - a.discount);
  return (
    <>
      <div className="head"><h1>Offers</h1></div>
      <div className="band">
      {lower.length > 0 ? <Products products={lower} eager={4} /> : <div className="empty"><p>There is no lower price at the moment.</p><p><Link href="/menu">See the menu</Link></p></div>}
      </div>
    </>
  );
};
export default Offers;
