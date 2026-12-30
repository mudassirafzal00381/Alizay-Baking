import TrackForm from '../../components/TrackForm';
import { whatsappLink } from '../../lib/contact';
import { answerWords, statusGuide } from '../../lib/tracking';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Track order', path: '/track', description: 'See how far your order is, with your order number and mobile number.' });

const Track = async ({ searchParams }) => {
  const number = String([(await searchParams).order].flat()[0] || '').slice(0, 20);
  const { settings } = await getShop();
  return (
    <div className="band narrow">
      <h1>Track your order</h1>
      <TrackForm key={number} number={number} whatsapp={whatsappLink(settings)} answer={answerWords(settings)} />
      <section className="meaning">
        <h2>When do we confirm?</h2>
        <p>{answerWords(settings)} Not heard from us? Write on WhatsApp with your order number.</p>
        <h2>What each status means</h2>
        {statusGuide().map(([title, steps]) => <details key={title}><summary>{title}</summary><dl>{steps.map(([name, words]) => <div key={name}><dt>{name}</dt><dd>{words}</dd></div>)}</dl></details>)}
      </section>
    </div>
  );
};
export default Track;
