import CartView from '../../components/CartView';
import { getShop, toMenu, toRules } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Cart', path: '/cart', description: 'Your cart', index: false });

const Cart = async () => {
  const { products, settings } = await getShop();
  return <div className="band narrow"><h1>Your cart</h1><CartView menu={toMenu(products)} rules={toRules(settings)} /></div>;
};
export default Cart;
