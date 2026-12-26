import OrderList from '../../../components/OrderList';
import { pageInfo } from '../../../lib/site';

export const metadata = pageInfo({ title: 'My orders', path: '/account/orders', description: 'Your orders', index: false });

const Orders = () => <div className="band narrow"><h1>My orders</h1><OrderList /></div>;
export default Orders;
