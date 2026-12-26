'use client';
import { usePathname } from 'next/navigation';
import CartLink from './CartLink';

// These pages have their own large button at the end
const WITHOUT = ['/cart', '/checkout', '/custom-cake'];

const BottomBar = ({ whatsapp }) => {
  if (WITHOUT.includes(usePathname())) return null;
  return <div className="bar">{whatsapp && <a href={whatsapp} target="_blank" rel="noopener">WhatsApp</a>}<CartLink long /></div>;
};
export default BottomBar;
