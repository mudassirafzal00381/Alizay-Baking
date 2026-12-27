import Link from 'next/link';
import { openingTimes, telLink, whatsappLink } from '../lib/contact';

const webLink = (link) => (/^https?:\/\//.test(link || '') ? link : '');
const PAGES = [
  ['Order', [['/menu', 'Menu'], ['/offers', 'Offers'], ['/custom-cake', 'Custom cakes'], ['/track', 'Track order'], ['/delivery', 'Delivery areas and charges']]],
  ['Help', [['/faq', 'Questions'], ['/contact', 'Contact'], ['/about', 'About us'], ['/refunds', 'Refund and cancellation']]],
  ['Rules', [['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/delete-account', 'Delete account']]],
];

const Footer = ({ settings }) => {
  const times = openingTimes(settings);
  const whatsapp = whatsappLink(settings);
  const social = [['Instagram', webLink(settings.instagram)], ['Facebook', webLink(settings.facebook)]].filter(([, link]) => link);
  const apps = [['Google Play', webLink(settings.playStoreLink)], ['App Store', webLink(settings.appStoreLink)]].filter(([, link]) => link);
  return (
    <footer className="foot">
      {apps.length > 0 && (
        <aside className="get-app" aria-label="Get the app">
          <p><strong>Get the app</strong> Order again in two taps and follow your order.</p>
          <p>{apps.map(([name, link]) => <a key={name} href={link} target="_blank" rel="noopener">{name}</a>)}</p>
        </aside>
      )}
      <div className="shop">
        <h2>{settings.storeName}</h2>
        {settings.address && <p>{settings.address}</p>}
        {times && <p>Open {times}</p>}
        {settings.phone && <p>Phone <a href={telLink(settings.phone)}>{settings.phone}</a></p>}
        {settings.foodLicence && <p>Food licence {settings.foodLicence}</p>}
        {whatsapp && <a className="whatsapp" href={whatsapp} target="_blank" rel="noopener">Ask on WhatsApp</a>}
      </div>
      {PAGES.map(([name, links]) => (
        <nav key={name} aria-label={name}><h3>{name}</h3><ul>{links.map(([href, label]) => <li key={href}><Link href={href} prefetch={false}>{label}</Link></li>)}</ul></nav>
      ))}
      {social.length > 0 && (
        <p className="elsewhere">
          {social.map(([name, link]) => <a key={name} href={link} target="_blank" rel="noopener">{name}</a>)}
        </p>
      )}
    </footer>
  );
};
export default Footer;
