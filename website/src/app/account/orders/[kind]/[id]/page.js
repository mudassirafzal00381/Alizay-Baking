import { notFound } from 'next/navigation';
import { accountLines } from '../../../../../components/Advance';
import OrderView from '../../../../../components/OrderView';
import { whatsappLink } from '../../../../../lib/contact';
import { getShop } from '../../../../../lib/shop';
import { pageInfo } from '../../../../../lib/site';

export const metadata = pageInfo({ title: 'My order', path: '/account/orders', description: 'Your order', index: false });

const Order = async ({ params }) => {
  const { kind, id } = await params;
  if (!['order', 'request'].includes(kind)) notFound();
  const { settings } = await getShop();
  return <div className="band narrow"><OrderView kind={kind === 'request' ? 'customOrders' : 'orders'} id={decodeURIComponent(id)} whatsapp={whatsappLink(settings)} accounts={accountLines(settings)} /></div>;
};
export default Order;
