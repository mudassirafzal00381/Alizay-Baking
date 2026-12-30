import { activeOffers } from '../../customer-app/src/utils/offers.js';
import Rows from './Rows';

const FIELDS = [
  ['title', 'Offer', 'text', 'Name of the offer'],
  ['items', 'What Is in It', 'text', 'Separate with a comma', 300],
  ['price', 'Price (PKR)', 'number', 'For everything together'],
  ['from', 'First Day', 'date'], ['until', 'Last Day', 'date'],
  ['terms', 'Terms', 'text', 'e.g. what it cannot be combined with', 300],
];

// Offers for the website. Without one that counts today, "Offers" is not in the website's menus.
const OfferSettings = ({ settings, setSettings }) => (
  <div style={{ marginBottom: '2rem', borderTop: '1px solid var(--glass-border)', paddingTop: '2rem' }}>
    <Rows
      title="Offers" addLabel="Add Offer" rows={settings.offers} empty={{ title: '', items: '', price: '', from: '', until: '', terms: '' }} fields={FIELDS}
      hint={`The website shows an offer from its first to its last day, with everything you write here. Customers order it on WhatsApp. Today it shows ${activeOffers(settings).length}. Only real offers: never raise a price first to lower it again.`}
      onChange={(offers) => setSettings({ ...settings, offers })}
    />
  </div>
);
export default OfferSettings;
