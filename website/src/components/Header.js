import Image from 'next/image';
import Link from 'next/link';
import logo from '../../../customer-app/assets/logo.png';
import CartLink from './CartLink';

const Header = ({ offers }) => (
  <header className="top">
    <Link className="brand" href="/"><Image src={logo} alt="" width={52} height={52} /><span>Alizay Baking</span></Link>
    <nav aria-label="Main">
      <Link href="/menu">Menu</Link>{offers && <Link className="now" href="/offers">Offers</Link>}<Link href="/custom-cake">Custom cakes</Link><Link href="/track">Track order</Link><Link href="/account">Account</Link>
    </nav>
    <CartLink className="cart" />
  </header>
);
export default Header;
