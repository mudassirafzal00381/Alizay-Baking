import CheckoutForm from '../../components/CheckoutForm';
import { deliveryAreas, whatsappLink } from '../../lib/contact';
import { getShop, toMenu } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Checkout', path: '/checkout', description: 'Finish your order', index: false });

const Checkout = async () => {
  const { products, settings } = await getShop();
  return (
    <div className="band narrow">
      <h1>Checkout</h1>
      <CheckoutForm menu={toMenu(products)} hours={{ openTime: settings.openTime, closeTime: settings.closeTime }} areas={deliveryAreas(settings)} address={settings.address || ''}
        advance={{ advancePercent: settings.advancePercent, advanceFrom: settings.advanceFrom, advanceForCustom: settings.advanceForCustom }}
        whatsapp={whatsappLink(settings, 'Assalam o Alaikum, I would like to place an order.')} />
    </div>
  );
};
export default Checkout;
