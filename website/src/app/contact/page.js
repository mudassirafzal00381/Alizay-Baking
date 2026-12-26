import Link from 'next/link';
import ContactList from '../../components/ContactList';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Contact', path: '/contact', description: 'WhatsApp, phone, address and opening times of Alizay Baking.' });

const Contact = async () => (
  <div className="band narrow">
    <h1>Contact</h1>
    <p>About an order? Please have the order number ready, or <Link href="/track">see how far it is</Link>.</p>
    <ContactList settings={(await getShop()).settings} />
  </div>
);
export default Contact;
