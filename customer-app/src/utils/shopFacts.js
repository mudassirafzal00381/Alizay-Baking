// What the bakery promises, in one place: the website and the app show the same answers and
// rules (FAQ, Contact, Delivery, Terms, Refunds). Fees, times and hours come from Settings.
// The other facts are the owner's answers of 30 December 2026. Change them here, nowhere else.
import { perPound } from './cakeChoices.js';
import { areasOf, clock, customLead, daysAhead, productLead, slotsOf } from './delivery.js';
import { toNumber } from './pricing.js';
import { ALLERGY_HINT, CAKE_STORAGE, deliveryWords, hoursText, rupees } from './shopWords.js';

export const FACTS = {
  area: 'Muzaffargarh', // where the bakery delivers while there is no list of areas
  changeHours: 12, // changes of a confirmed order, before the delivery time
  problemHours: 2, // to tell the bakery that something is wrong
  busyDays: '2 to 3', // days ahead for Eid and other busy days
  replyFrom: '08:00', replyTo: '22:00', // answers on WhatsApp and phone, while Settings has nothing else
};
// The bakery's own pages, as the owner gave them on 30 December 2026. What Settings says comes first.
export const SOCIAL = { facebook: 'https://www.facebook.com/alizaybaking', instagram: 'https://www.instagram.com/alizay_baking', tiktok: 'https://www.tiktok.com/@alizay_baking' };
export const socialPages = (settings) => Object.fromEntries(Object.entries(SOCIAL).map(([key, usual]) => [key, String(settings?.[key] || '').trim() || usual]));
// Terms, Refunds and Privacy
export const POLICY_DATE = '1 January 2027';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const between = (from, to) => (TIME.test(from || '') && TIME.test(to || '') ? `${clock(from)} to ${clock(to)}, every day` : '');
export const openingTimes = ({ openTime, closeTime } = {}) => between(openTime, closeTime);
export const replyTimes = ({ replyFrom, replyTo } = {}) => between(replyFrom, replyTo) || between(FACTS.replyFrom, FACTS.replyTo);

// The owner's own link, or a search for the address
export const shopMapLink = ({ mapsLink, address } = {}) => (/^https:\/\//.test(mapsLink || '') ? mapsLink
  : address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : '');

const plainAreas = (settings) => String(settings?.deliveryAreas || '').split(/[\n,]/).map((area) => area.trim()).filter(Boolean);
export const areaNames = (settings) => (areasOf(settings).length > 0 ? areasOf(settings).map(({ name }) => name) : plainAreas(settings));
export const whereWords = (settings) => (areaNames(settings).length > 0 ? `We deliver to: ${areaNames(settings).join(', ')}.` : `We deliver everywhere in ${FACTS.area}.`);
// Short, for the first page: "Muzaffargarh", or the one or two areas the bakery has entered
export const placeWords = (settings) => { const names = areaNames(settings); return names.length === 1 || names.length === 2 ? names.join(' and ') : FACTS.area; };
export const OUTSIDE = 'Somewhere else? Please ask us on WhatsApp before you order. Without our yes we cannot deliver there, but you can always collect your order.';
export const VENUE = 'Yes, we bring your cake to the hall or venue, at the normal delivery charge of the place. We do not set it up or decorate there: please have somebody ready who receives it, and a flat, cool table.';

export const leadWords = (settings) => {
  const [usual, wedding] = [productLead(settings, {}), productLead(settings, { category: 'Wedding' })];
  return `${usual > 0 ? `Please order at least ${hoursText(usual)} ahead` : 'You can ask for today, we then check if we can make it'}. Custom cakes need at least ${hoursText(customLead(settings))}${wedding > 0 ? `, wedding cakes at least ${hoursText(wedding)}` : ''}. Some products need longer: you see it on their page.`;
};
export const daysWords = (settings) => `You can order up to ${daysAhead(settings, [])} days ahead, and custom, wedding and event cakes up to ${daysAhead(settings, [{ custom: true }])} days ahead.`;

// '' when the bakery asks for nothing in advance
export const depositWords = (settings) => {
  const percent = ['', null, undefined].includes(settings?.advancePercent) ? 50 : toNumber(settings.advancePercent);
  const from = toNumber(settings?.advanceFrom);
  const what = [settings?.advanceForCustom !== false && 'custom cakes', from > 0 && `orders from ${rupees(from)}`].filter(Boolean).join(' and ');
  return percent > 0 && what ? `For ${what} we ask for ${percent}% of the total in advance. You see the amount before you order. We start when it has arrived in our account.` : '';
};
export const ACCOUNT_WORDS = 'We send you our payment account ourselves, on WhatsApp or in the chat of our app, when we confirm your order. It is not on our website.';
export const FRAUD_WORDS = 'We never ask for your OTP or PIN. Somebody else asks for money in our name, or you are not sure? Do not pay, and call us first.';
export const CASH_WORDS = 'You pay in cash when you receive or collect your order.';

export const CANCEL_WORDS = 'You can cancel until we have confirmed your order. After that it is final, for every kind of cake, because we buy the ingredients and keep the time free for you.';
export const DEPOSIT_BACK = 'An advance is not paid back after we have confirmed the order. If we cannot make or deliver your order, you get the whole advance back.';
export const CHANGE_WORDS = `After we have confirmed your order, you can change the message, the design or the date until ${FACTS.changeHours} hours before the delivery or pickup time, if we can still make it. If a change costs more, we tell you the new price first. Write to us on WhatsApp with your order number.`;
export const PROBLEM_WORDS = `Baked goods are fresh, so we do not take them back. If your order is damaged, wrong or not good, please contact us within ${FACTS.problemHours} hours after you received it and send a picture. We look at every case and find a solution with you.`;

// [what, until when it can be cancelled, until when it can be changed]
export const cancelRows = () => ['Cakes, cupcakes, cookies and more from the menu', 'Custom cakes', 'Wedding cakes']
  .map((what) => [what, 'Until we have confirmed it', `Until ${FACTS.changeHours} hours before`]);

// Questions that have the same answer in the app and on the website
export const sharedQuestions = (settings) => [
  { icon: 'time-outline', q: 'How early should I order?', a: `${leadWords(settings)} ${daysWords(settings)}` },
  { icon: 'calendar-outline', q: 'How early for Eid and other busy days?', a: `Please order ${FACTS.busyDays} days ahead, and earlier if you can: a day can be full. A cake that needs more preparation keeps its own time.` },
  { icon: 'people-outline', q: 'How much cake do I need?', a: `One pound is enough for ${perPound(settings)} people. How many exactly depends on how large you cut the pieces.` },
  { icon: 'color-palette-outline', q: 'Fondant or cream?', a: 'We make both. Fondant is a smooth sugar cover: good for figures and exact shapes, and sweeter. Cream is softer and lighter, and has to stay cool. Not sure? Send us your picture, and we tell you what fits.' },
  { icon: 'egg-outline', q: 'Do you make eggless cakes?', a: `Yes, on order. Please write "eggless" in the note, or ask us first. ${ALLERGY_HINT}` },
  { icon: 'leaf-outline', q: 'What is in it? I have an allergy.', a: `If we have entered the ingredients and allergens of a product, you see them on its page. If you do not see them there, please ask us. ${ALLERGY_HINT}` },
  { icon: 'restaurant-outline', q: 'Can I taste a cake before I order?', a: 'No, we do not offer tastings. You can order a small cake from the menu first.' },
  { icon: 'bicycle-outline', q: 'What does delivery cost, and where do you deliver?', a: `${deliveryWords(settings)} ${whereWords(settings)} Collecting it from the bakery is free. You see the total before you order.` },
  { icon: 'location-outline', q: 'I live somewhere else. Can you deliver?', a: OUTSIDE },
  { icon: 'business-outline', q: 'Do you deliver to a wedding hall and set the cake up?', a: VENUE },
  { icon: 'card-outline', q: 'How do I pay?', a: [CASH_WORDS, depositWords(settings), depositWords(settings) && 'The rest you pay in cash.'].filter(Boolean).join(' ') },
  ...(depositWords(settings) ? [{ icon: 'wallet-outline', q: 'Where do I pay the advance, and do I get it back?', a: `${ACCOUNT_WORDS} ${DEPOSIT_BACK}` }] : []),
  { icon: 'shield-checkmark-outline', q: 'How do I know that a message is really from you?', a: FRAUD_WORDS },
  { icon: 'close-circle-outline', q: 'Can I cancel?', a: CANCEL_WORDS },
  { icon: 'create-outline', q: 'Can I change something after you have confirmed it?', a: CHANGE_WORDS },
  { icon: 'snow-outline', q: 'How do I keep and carry the cake?', a: `Carry it flat, on the floor of the car and not on a seat, and keep the car cool. ${CAKE_STORAGE} With a special design, ask us when you get it.` },
];
export const slotTimes = (settings) => (slotsOf(settings).length > 0 ? slotsOf(settings).map(({ label }) => label).join(', ') : openingTimes(settings).replace(', every day', '') || 'You choose the time at checkout');
