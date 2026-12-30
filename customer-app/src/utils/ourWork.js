// Proof of the bakery's own work: cakes it has made (`portfolio`), reviews that came in outside
// the app, and the page "About us". Used by the website and the admin panel. Nothing here is ever
// filled in by us: what the owner has not entered is not shown.
import { toNumber } from './pricing.js';

const clean = (value) => String(value ?? '').trim();
const above0 = (value) => (toNumber(value) > 0 ? toNumber(value) : 0);

// Where a review was written, when the bakery enters it. Keep in step with firestore.rules.
export const REVIEW_SOURCES = ['Google', 'Facebook', 'Instagram', 'WhatsApp', 'In person'];
// The samples from the beginning have neither a customer nor somebody who entered them
export const isRealReview = (row) => Boolean(row?.userId || (row?.addedBy && REVIEW_SOURCES.includes(row.source)));

// The texts of "About us": [field, title on the website, question in the admin panel, most letters]
export const ABOUT_FIELDS = [
  ['story', 'Our story', 'How did the bakery begin?', 1500],
  ['experience', 'Experience', 'Since when do you bake? Courses, certificates?', 600],
  ['hygiene', 'A clean kitchen', 'What do you do every day for hygiene?', 800],
  ['sourcing', 'Our ingredients', 'Where do butter, cream, eggs and flour come from?', 800],
  ['events', 'Weddings and events', 'Which events have you baked for?', 800],
];
export const toAbout = (doc) => ({
  name: clean(doc?.name),
  hasPhoto: doc?.hasPhoto === true,
  ...Object.fromEntries(ABOUT_FIELDS.map(([key]) => [key, clean(doc?.[key])])),
});

// One cake of the portfolio. Weight, people and price are 0 when the owner does not know them.
export const toWork = (doc) => ({
  id: doc.id,
  title: clean(doc.title),
  occasion: clean(doc.occasion),
  pounds: above0(doc.pounds),
  serves: above0(doc.serves),
  price: above0(doc.price),
  tiers: above0(doc.tiers),
  flavour: clean(doc.flavour),
  atEvent: doc.atEvent === true,
});
