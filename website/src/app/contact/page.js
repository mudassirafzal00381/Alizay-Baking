import Link from 'next/link';
import { accountLines, Safety } from '../../components/Advance';
import ContactList from '../../components/ContactList';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Contact', path: '/contact', description: 'WhatsApp, phone, address and opening times of Alizay Baking.' });

const Contact = async () => {
  const { settings } = await getShop();
  return <div className="band narrow">
    <h1>Contact</h1>
    <p>About an order? Please have the order number ready, or <Link href="/track">see how far it is</Link>.</p>
    <ContactList settings={settings} />
    <Safety accounts={accountLines(settings)} />
    <p>These are our only official numbers and accounts. Somebody else asks for money in our name? Do not pay, and tell us.</p>
  </div>;
};
export default Contact;
