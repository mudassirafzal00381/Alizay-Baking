import Image from 'next/image';
import Link from 'next/link';
import { ABOUT_FIELDS } from '../../../../customer-app/src/utils/ourWork.js';
import ContactList from '../../components/ContactList';
import Voices from '../../components/Voices';
import { getShop, getVoices } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'About our Home Bakery in Muzaffargarh', path: '/about', description: 'Alizay Baking is a home bakery in Muzaffargarh. Who bakes your cake, and how ordering works.' });

const About = async () => {
  const { about, categories, settings, works } = await getShop();
  const voices = await getVoices();
  // Only what the owner has written: without it the page is short, and nothing is made up
  const parts = ABOUT_FIELDS.filter(([key]) => about[key]);
  return (
    <>
    <div className="band narrow words-page">
      <h1>About {settings.storeName}</h1>
      <p>We bake to order{categories.length > 0 ? `: ${categories.slice(0, 5).map((item) => item.name.toLowerCase()).join(', ')} and your own designs` : ' and make your own designs'}. Your cake is made for your date, with your message on it.</p>
      <p>You can order here on the website, or ask us on WhatsApp first.</p>
      <div className="actions"><Link className="main" href="/menu">See the menu</Link><Link className="second" href="/custom-cake">Design your own</Link></div>
      {(about.hasPhoto || about.name) && (
        <figure className="portrait">
          {about.hasPhoto && <Image src={about.photo} alt={about.name || 'The baker'} width={800} height={800} sizes="(max-width: 800px) 100vw, 420px" />}
          {about.name && <figcaption><b>{about.name}</b> Baker at {settings.storeName}</figcaption>}
        </figure>
      )}
      {parts.map(([key, title]) => <section key={key}><h2>{title}</h2><p className="about">{about[key]}</p></section>)}
      {works.length > 0 && <p><Link href="/our-cakes">See the cakes we have made</Link></p>}
      <h2>Where to find us</h2>
      {about.shopPhoto && <Image className="shopfront" src={about.shopPhoto.photo} alt={about.shopPhoto.alt || 'Our bakery'} width={1200} height={800} sizes="(max-width: 800px) 100vw, 760px" />}
      <ContactList settings={settings} />
    </div>
    <Voices voices={voices} settings={settings} most={12} />
    </>
  );
};
export default About;
