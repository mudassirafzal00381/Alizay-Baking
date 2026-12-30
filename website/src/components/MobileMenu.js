'use client';
// The pages behind one button on a phone. A <details> also opens before the page can react.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef } from 'react';

const MobileMenu = ({ links, whatsapp }) => {
  const path = usePathname();
  const box = useRef(null);
  const close = () => { if (box.current) box.current.open = false; };
  const onKeyDown = (event) => {
    if (event.key !== 'Escape' || !box.current.open) return;
    close();
    box.current.querySelector('summary').focus();
  };
  // With the keyboard past the last link; a tap on a phone has no new target and changes nothing
  const onBlur = (event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close(); };
  return (
    <details className="pages" ref={box} key={path} onKeyDown={onKeyDown} onBlur={onBlur}>
      <summary><span className="unseen">All pages</span></summary>
      <nav aria-label="All pages">
        <ul>
          {links.map(([href, name]) => <li key={href}><Link href={href} prefetch={false} onClick={close} aria-current={path === href ? 'page' : undefined}>{name}</Link></li>)}
          {whatsapp && <li><a href={whatsapp} target="_blank" rel="noopener" onClick={close}>Ask on WhatsApp</a></li>}
        </ul>
      </nav>
    </details>
  );
};
export default MobileMenu;
