import { accountLines } from '../../components/Advance';
import Confirmation from '../../components/Confirmation';
import { whatsappLink } from '../../lib/contact';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Order received', path: '/order-confirmation', description: 'Your order', index: false });

const Page = async () => {
  const { settings } = await getShop();
  return <div className="band narrow"><Confirmation whatsapp={whatsappLink(settings)} accounts={accountLines(settings)} /></div>;
};
export default Page;
