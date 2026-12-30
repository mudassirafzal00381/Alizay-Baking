// The pages for one occasion: /occasion/birthday and so on. Prices, times and answers come from
// the menu and the settings; only names and short texts stand here.
import { hoursNeeded, productLead } from '../../../customer-app/src/utils/delivery.js';
import { perPound, servingsFor } from '../../../customer-app/src/utils/cakeChoices.js';
import { tiersFor } from '../../../customer-app/src/utils/cakePlan.js';
import { sameName } from '../../../customer-app/src/utils/occasions.js';
import { isCake } from '../../../customer-app/src/utils/pricing.js';
import { daysWords, FACTS, sharedQuestions } from '../../../customer-app/src/utils/shopFacts.js';
import { hoursText } from '../../../customer-app/src/utils/shopWords.js';
import { perUnit } from '../../../customer-app/src/utils/units.js';
import { rupees } from './format.js';

const COLOURS = ['Can you match my colours or theme?', 'Tell us the colours in the custom cake form and add up to three pictures. We tell you what is possible, and the price, before anything is baked.'];
const NAME = ['Can you write a name on the cake?', 'Yes, up to 50 letters fit on a cake. You type them when you order, and see them again before you send it.'];

// `ask`: questions of the FAQ that matter here, by the beginning of the question
export const LANDINGS = [
  { slug: 'birthday', name: 'Birthday', title: 'Birthday cakes', one: 'a birthday cake', words: 'With the name, the age and the colours you choose, for children and grown-ups.', pounds: [1, 2, 3, 5],
    drawing: { colour: 'Pink', sponge: 'Chocolate', top: 'Candles', words: 'Happy Birthday' }, own: [NAME, COLOURS], ask: ['How early should', 'Do you make eggless', 'What does delivery', 'How do I pay'] },
  { slug: 'wedding', name: 'Wedding', title: 'Wedding cakes', one: 'a wedding cake', words: 'In tiers, in cream or fondant, planned for the number of your guests.', pounds: [6, 12, 25, 40],
    drawing: { colour: 'White', top: 'Roses' }, own: [COLOURS], ask: ['Do you deliver to a wedding', 'Fondant or cream', 'How early should', 'Where do I pay the advance', 'Can I cancel'] },
  { slug: 'anniversary', name: 'Anniversary', title: 'Anniversary cakes', one: 'an anniversary cake', words: 'For the two of you or for the whole family, with your names and your date.', pounds: [1, 2, 3, 5],
    drawing: { colour: 'Peach', tiers: 2, top: 'Roses', words: 'Together' }, own: [NAME], ask: ['How early should', 'Fondant or cream', 'What does delivery', 'How do I pay'] },
  { slug: 'baby-shower', name: 'Baby Shower', title: 'Baby shower cakes', one: 'a baby shower cake', words: 'In soft colours, with the words you want to say to the parents.', pounds: [2, 3, 5, 8],
    drawing: { colour: 'Blue', tiers: 2, top: 'Cherries', words: 'Hello baby' }, own: [COLOURS, NAME], ask: ['Do you make eggless', 'How early should', 'What does delivery', 'How do I pay'] },
  { slug: 'eid', name: 'Eid', title: 'Eid cakes and sweets', one: 'an Eid cake', words: 'For the family table and as a present when you visit.', pounds: [1, 2, 3, 5],
    drawing: { colour: 'Peach', top: 'Cherries', words: 'Eid Mubarak' }, own: [NAME], ask: ['How early for Eid', 'What does delivery', 'I live somewhere else', 'How do I pay'] },
];
export const landingPath = (name) => { const found = LANDINGS.find((item) => sameName(item.name, name)); return found ? `/occasion/${found.slug}` : ''; };

const fits = (occasion) => ({ occasions }) => occasions.some((one) => sameName(one, occasion));
export const productsFor = (occasion, products) => products.filter((item) => item.inStock && fits(occasion)(item));
export const worksFor = (occasion, works) => works.filter((item) => sameName(item.occasion, occasion));
export const questionsAbout = ({ own, ask }, settings) => {
  const shared = sharedQuestions(settings);
  return [...ask.map((start) => shared.find(({ q }) => q.startsWith(start))).filter(Boolean).map(({ q, a }) => [q, a]), ...own];
};

// The lowest price that somebody can really order today: { amount, text } or null. Cakes first,
// so that "from" is never the price of one cookie. Sold out products do not count.
export const startingPrice = (products) => {
  const open = products.filter((item) => item.inStock && item.price > 0);
  const cakes = open.filter((item) => isCake(item.category) && item.priceUnit === 'lb');
  const list = cakes.length > 0 ? cakes : open;
  if (list.length === 0) return null;
  const best = list.reduce((low, item) => (item.price < low.price ? item : low));
  return { amount: best.price, cake: cakes.length > 0, text: `From ${rupees(best.price)} ${perUnit(best)}` };
};

// "24 hours" for a normal order; '' when the bakery also takes orders for right now
export const leadFor = (settings) => { const hours = productLead(settings, {}); return hours > 0 ? hoursText(hours) : ''; };
// How early for this occasion, also when the cake is made to order
export const leadWordsFor = (occasion, settings) => {
  const wedding = sameName(occasion, 'Wedding');
  const hours = hoursNeeded(settings, [{ product: { category: wedding ? 'Wedding Cakes' : 'Birthday Cakes' }, custom: true }]);
  return { short: hoursText(hours), long: `Please order at least ${hoursText(hours)} ahead.${sameName(occasion, 'Eid') ? ` In the days before Eid better ${FACTS.busyDays} days ahead, because a day can be full.` : ''} ${daysWords(settings)}` };
};

// How much cake for how many people: [{ pounds, people, tiers }]
export const servingsGuide = (settings, pounds) => pounds.map((lb) => ({ pounds: lb, people: servingsFor(lb, settings), tiers: tiersFor(settings, lb) }));
export { perPound };
