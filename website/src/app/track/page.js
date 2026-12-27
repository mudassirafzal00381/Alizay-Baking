import { accountLines } from '../../components/Advance';
import TrackForm from '../../components/TrackForm';
import { whatsappLink } from '../../lib/contact';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Track order', path: '/track', description: 'See how far your order is, with your order number and mobile number.' });

const Track = async ({ searchParams }) => {
  const number = String([(await searchParams).order].flat()[0] || '').slice(0, 20);
  const { settings } = await getShop();
  return (
    <div className="band narrow">
      <h1>Track your order</h1>
      <TrackForm key={number} number={number} whatsapp={whatsappLink(settings)} accounts={accountLines(settings)} />
    </div>
  );
};
export default Track;
