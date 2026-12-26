import Link from 'next/link';
import ContactList from '../../components/ContactList';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'About us', path: '/about', description: 'Who bakes your cake, and how ordering works.' });

const About = async () => {
  const { categories, settings } = await getShop();
  return (
    <div className="band narrow words-page">
      <h1>About {settings.storeName}</h1>
      <p>We bake to order{categories.length > 0 ? `: ${categories.slice(0, 5).map((item) => item.name.toLowerCase()).join(', ')} and your own designs` : ' and make your own designs'}. Your cake is made for your date, with your message on it.</p>
      <p>You can order here on the website, or ask us on WhatsApp first.</p>
      <div className="actions"><Link className="main" href="/menu">See the menu</Link><Link className="second" href="/custom-cake">Design your own</Link></div>
      <h2>Where to find us</h2>
      <ContactList settings={settings} />
    </div>
  );
};
export default About;
