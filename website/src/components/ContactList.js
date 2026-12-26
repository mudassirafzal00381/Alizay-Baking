import { openingTimes, telLink, whatsappLink } from '../lib/contact';

const ContactList = ({ settings }) => {
  const whatsapp = whatsappLink(settings, 'Assalam o Alaikum, ');
  const rows = [
    whatsapp && ['WhatsApp', <a key="w" href={whatsapp} target="_blank" rel="noopener">{settings.whatsapp}</a>],
    settings.phone && ['Phone', <a key="p" href={telLink(settings.phone)}>{settings.phone}</a>],
    settings.email && ['Email', <a key="e" href={`mailto:${settings.email}`}>{settings.email}</a>],
    settings.address && ['Address', settings.address],
    openingTimes(settings) && ['Open', openingTimes(settings)],
    settings.foodLicence && ['Food licence', settings.foodLicence],
  ].filter(Boolean);
  if (rows.length === 0) return <p>Our phone number and address will be here soon.</p>;
  return <dl className="bill contact">{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>;
};
export default ContactList;
