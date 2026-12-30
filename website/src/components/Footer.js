import Link from 'next/link';
import { placeWords } from '../../../customer-app/src/utils/shopFacts.js';
import { LANDINGS, landingPath } from '../lib/occasions';
import { openingTimes, socialLinks, telLink, whatsappLink } from '../lib/contact';

const webLink = (link) => (/^https?:\/\//.test(link || '') ? link : '');
const PAGES = [
  ['Order', [['/menu', 'Menu'], ['/offers', 'Offers'], ['/custom-cake', 'Custom cakes'], ['/our-cakes', 'Our cakes'], ['/track', 'Track order'], ['/delivery', 'Delivery areas and charges']]],
  ['Occasions', LANDINGS.map(({ name, title }) => [landingPath(name), title])],
  ['Help', [['/faq', 'Questions'], ['/contact', 'Contact'], ['/about', 'About us'], ['/refunds', 'Refund and cancellation']]],
  ['Rules', [['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/delete-account', 'Delete account']]],
];

const Footer = ({ settings, offers, works }) => {
  const times = openingTimes(settings);
  const whatsapp = whatsappLink(settings);
  const social = socialLinks(settings);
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
        <p>Home bakery in {placeWords(settings)}</p>
        {settings.address && <p>{settings.address}</p>}
        {times && <p>Open {times}</p>}
        {settings.phone && <p>Phone calls <a href={telLink(settings.phone)}>{settings.phone}</a></p>}
        {settings.foodLicence && <p>Food licence {settings.foodLicence}</p>}
        {whatsapp && <a className="whatsapp" href={whatsapp} target="_blank" rel="noopener">Ask on WhatsApp</a>}
      </div>
      {PAGES.map(([name, links]) => (
        <nav key={name} aria-label={name}><h3>{name}</h3><ul>{links.filter(([href]) => (offers || href !== '/offers') && (works || href !== '/our-cakes')).map(([href, label]) => <li key={href}><Link href={href} prefetch={false}>{label}</Link></li>)}</ul></nav>
      ))}
      {social.length > 0 && (
        <p className="elsewhere">
          <b>Follow us</b>
          {social.map(([name, link]) => <a key={name} href={link} target="_blank" rel="noopener">{name}</a>)}
        </p>
      )}
    </footer>
  );
};
export default Footer;
