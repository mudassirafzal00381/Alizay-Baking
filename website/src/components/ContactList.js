import { replyTimes, shopMapLink } from '../../../customer-app/src/utils/shopFacts.js';
import { openingTimes, socialLinks, telLink, whatsappLink } from '../lib/contact';

const ContactList = ({ settings }) => {
  const whatsapp = whatsappLink(settings, 'Assalam o Alaikum, ');
  const map = shopMapLink(settings);
  const social = socialLinks(settings);
  const rows = [
    whatsapp && ['WhatsApp', <><a href={whatsapp} target="_blank" rel="noopener">{settings.whatsapp}</a><small>Fastest reply: WhatsApp</small></>],
    settings.phone && ['Phone calls', <a href={telLink(settings.phone)}>{settings.phone}</a>],
    (whatsapp || settings.phone) && ['We answer', replyTimes(settings)],
    settings.email && ['Email', <a href={`mailto:${settings.email}`}>{settings.email}</a>],
    settings.address && ['Address', <>{settings.address}{map && <small><a href={map} target="_blank" rel="noopener noreferrer">Open in Google Maps</a></small>}</>],
    openingTimes(settings) && ['Bakery open', openingTimes(settings)],
    social.length > 0 && ['Follow us', social.map(([name, link], index) => <span key={name}>{index > 0 && ', '}<a href={link} target="_blank" rel="noopener">{name}</a></span>)],
    settings.foodLicence && ['Food licence', settings.foodLicence],
  ].filter(Boolean);
  if (rows.length === 0) return <p>Our phone number and address will be here soon.</p>;
  return <dl className="bill contact">{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>;
};
export default ContactList;
