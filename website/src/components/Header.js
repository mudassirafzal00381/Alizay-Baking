import Image from 'next/image';
import Link from 'next/link';
import logo from '../../../customer-app/assets/logo.png';
import CartLink from './CartLink';

const Header = ({ offers }) => (
  <header className="top">
    <Link className="brand" href="/"><span className="mark"><Image src={logo} alt="" width={120} height={120} loading="eager" /></span><span>Alizay Baking<small>Home Bakery</small></span></Link>
    <nav aria-label="Main">
      <Link href="/menu">Menu</Link>{offers && <Link className="now" href="/offers">Offers</Link>}<Link href="/custom-cake">Custom cakes</Link><Link href="/track">Track order</Link><Link href="/account">Account</Link>
    </nav>
    <CartLink className="cart" />
  </header>
);
export default Header;
