import Image from 'next/image';
import Link from 'next/link';
import logo from '../../../customer-app/assets/logo.png';
import CartLink from './CartLink';
import MobileMenu from './MobileMenu';

const Header = ({ offers, works, whatsapp }) => {
  const links = [['/menu', 'Menu'], ...(offers ? [['/offers', 'Offers']] : []), ['/custom-cake', 'Custom cakes'], ['/track', 'Track order'], ['/account', 'Account']];
  return (
    <header className="top">
      <Link className="brand" href="/" prefetch={false}><span className="mark"><Image src={logo} alt="" width={120} height={120} loading="eager" /></span><span>Alizay Baking<small>Home Bakery</small></span></Link>
      <nav className="wide-only" aria-label="Main">
        {links.map(([href, name]) => <Link key={href} href={href} prefetch={false}>{name}</Link>)}
        {whatsapp && <a href={whatsapp} target="_blank" rel="noopener">WhatsApp</a>}
      </nav>
      <CartLink className="cart" />
      <MobileMenu whatsapp={whatsapp} links={[...links, ...(works ? [['/our-cakes', 'Our cakes']] : []), ['/delivery', 'Delivery areas and charges'], ['/faq', 'Questions'], ['/contact', 'Contact']]} />
    </header>
  );
};
export default Header;
