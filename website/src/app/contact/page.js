import Link from 'next/link';
import { FRAUD_WORDS } from '../../../../customer-app/src/utils/shopFacts.js';
import ContactForm from '../../components/ContactForm';
import ContactList from '../../components/ContactList';
import { whatsappLink } from '../../lib/contact';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Cake Shop in Muzaffargarh: Contact', path: '/contact', description: 'Order a cake in Muzaffargarh by WhatsApp or phone: phone, address, opening times and a message form of Alizay Baking.' });

const Contact = async () => {
  const { settings } = await getShop();
  return <div className="band narrow">
    <h1>Contact</h1>
    <p>About an order? Please have the order number ready, or <Link href="/track">see how far it is</Link>.</p>
    <ContactList settings={settings} />
    <ContactForm whatsapp={whatsappLink(settings)} email={settings.email || ''} />
    <aside className="message" aria-label="Pay safely"><p><strong>Pay safely.</strong> {FRAUD_WORDS}</p></aside>
  </div>;
};
export default Contact;
