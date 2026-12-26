import CartView from '../../components/CartView';
import { getShop, toMenu } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Cart', path: '/cart', description: 'Your cart', index: false });

const Cart = async () => <div className="band narrow"><h1>Your cart</h1><CartView menu={toMenu((await getShop()).products)} /></div>;
export default Cart;
