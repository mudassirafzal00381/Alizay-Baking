// Delivery areas, time slots, preparation time and map links, from Settings (settings/global)
// and the menu, for the app, the website and the admin panel. The server decides again with
// functions/delivery.js: keep both files in step (tests/functions/delivery.test.js compares them).
import { oneFee } from './pricing.js';
import { soldByWeight } from './units.js';

const toNumber = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);

const HOUR = 3600000;
const MAX_LEAD = 720; // 30 days
const MAX_DAYS = 365;
// The owner's choices of 30 December 2026, used while Settings has nothing else. Hours and days.
const USUAL = { lead: 24, weddingLead: 72, customLead: 24, orderDays: 7, eventDays: 90 };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const listOf = (value) => (Array.isArray(value) ? value : []);
const areasOf = (settings) => listOf(settings?.deliveryZones)
  .map((zone) => ({ name: String(zone?.name || '').trim(), fee: Math.max(0, Math.round(toNumber(zone?.fee))), freeAbove: Math.max(0, toNumber(zone?.freeAbove)) }))
  .filter((zone) => zone.name);
const findArea = (settings, name) => areasOf(settings).find((zone) => zone.name === name) || null;

// Without a list of areas there is one price for everywhere
const feeFor = (settings, subtotal, fulfillmentType, areaName) => {
  if (fulfillmentType === 'pickup') return 0;
  const { fee, freeAbove } = findArea(settings, areaName) || oneFee(settings);
  return freeAbove > 0 && subtotal >= freeAbove ? 0 : fee; // 0 means: never free
};

// "21:00" -> "9:00 PM"
const clock = (time) => {
  const [hours, minutes] = time.split(':').map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
};
const slotsOf = (settings) => listOf(settings?.deliverySlots)
  .filter((slot) => TIME.test(slot?.from) && TIME.test(slot?.to) && slot.from < slot.to)
  .map(({ from, to, limit }) => ({ id: `${from}-${to}`, from, to, limit: Math.max(0, Math.floor(toNumber(limit))), label: `${clock(from)} - ${clock(to)}` }))
  .sort((a, b) => a.id.localeCompare(b.id));

const leadHours = (value) => Math.min(MAX_LEAD, Math.max(0, toNumber(value)));
const setting = (value, usual) => ([undefined, null, ''].includes(value) || !Number.isFinite(Number(value)) ? usual : Number(value));
// Never less than 24 hours: promised in the terms
const customLead = (settings) => Math.max(USUAL.customLead, leadHours(setting(settings?.customLeadHours, USUAL.customLead)));
const isWedding = (product) => /wedding/i.test(product?.category || '');
// A product's own hours; an empty field or 0 means: as in Settings
const productLead = (settings, product) => leadHours(product?.leadHours)
  || leadHours(isWedding(product) ? setting(settings?.weddingLeadHours, USUAL.weddingLead) : setting(settings?.defaultLeadHours, USUAL.lead));

// `lines`: { product, custom }; custom means with a design of the customer
const isCustomLine = ({ product, custom }) => Boolean(custom) || /custom/i.test(product?.category || '');
// Custom and wedding cakes, and cakes for an occasion (birthday, graduation...): booked long before.
// Not cookies or cupcakes, although they suit an occasion too.
const hasOccasion = ({ occasions, occasion } = {}) => (Array.isArray(occasions) ? occasions : [occasion]).some((name) => String(name || '').trim());
const isEventLine = (line) => isCustomLine(line) || isWedding(line.product) || (soldByWeight(line.product) && hasOccasion(line.product || {}));
// The slowest item decides.
const hoursNeeded = (settings, lines) => Math.max(0, ...lines.map((line) => Math.max(productLead(settings, line.product), isCustomLine(line) ? customLead(settings) : 0)));
// How many days after today can be chosen. One event cake opens the long list for the whole
// order, and it is never so short that nothing is left to choose.
const daysAhead = (settings, lines) => {
  const days = lines.some(isEventLine) ? setting(settings?.eventDays, USUAL.eventDays) : setting(settings?.orderDays, USUAL.orderDays);
  return Math.min(MAX_DAYS, Math.max(1, Math.floor(days), Math.ceil(hoursNeeded(settings, lines) / 24) + 1));
};
// { date, reason } when the bakery is closed on that day
const closedOn = (settings, day) => { const found = listOf(settings?.closedDates).find((item) => item?.date === day); return found ? { date: day, reason: String(found.reason || '').trim() } : null; };
const closedText = (closed) => `We are closed on this day${closed.reason ? ` (${closed.reason})` : ''}. Please choose another date.`;
const dayLimit = (settings) => Math.max(0, Math.floor(toNumber(settings?.maxOrdersPerDay))); // 0: no limit

// Pakistan is always 5 hours ahead of UTC
const moment = (day, time) => Date.parse(`${day}T${time}:00+05:00`);
// The first time in a text like "5:30 PM", "5 baje" or "10:00 AM - 1:00 PM". When it is not
// clear, the later meaning counts, so that nobody is refused by mistake.
const readTime = (text) => {
  const found = /(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?/i.exec(String(text || ''));
  let hours = Number(found?.[1]);
  const minutes = found?.[2] || '00';
  if (!found || hours > 23 || Number(minutes) > 59) return '23:59';
  const half = (found[3] || '').toLowerCase();
  if (half === 'am') hours %= 12;
  else if (hours < 12) hours += 12;
  return `${String(hours).padStart(2, '0')}:${minutes}`;
};
// `time` as 17:30; use readTime for what somebody has typed
const isTooSoon = (day, time, hours, now = new Date()) => hours > 0 && moment(day, time) < now.getTime() + hours * HOUR;

// A typed time has to be one when the bakery is open, and not over yet. "9" can mean morning or
// evening: it is refused only when neither fits. '' means: fine. Without saved hours nothing is closed.
const typedTimeProblem = (settings, day, text, now = new Date()) => {
  const { openTime: open, closeTime: close } = settings || {};
  const last = readTime(text);
  const early = /\d\s*(am|pm)/i.test(text) || last < '12:00' ? last : `${String(Number(last.slice(0, 2)) - 12).padStart(2, '0')}${last.slice(2)}`;
  const written = Number(/\d{1,2}/.exec(String(text))?.[0]);
  const times = written > 12 ? [last] : [...new Set([early, last])]; // 17:30 has one meaning
  const isOpen = (time) => !TIME.test(open) || !TIME.test(close) || open === close
    || (open < close ? time >= open && time <= close : time >= open || time <= close);
  const openTimes = times.filter(isOpen);
  if (openTimes.length === 0) return `We are open from ${clock(open)} to ${clock(close)}. Please choose a time in between.`;
  return openTimes.every((time) => isTooSoon(day, time, 0.0001, now)) ? 'This time has passed. Please choose a later one.' : '';
};
const earliestText = (hours, now = new Date()) => {
  const there = new Date(Math.ceil((now.getTime() + hours * HOUR) / HOUR) * HOUR + 5 * HOUR);
  const names = (list, i) => list.split(' ')[i];
  return `${names('Sunday Monday Tuesday Wednesday Thursday Friday Saturday', there.getUTCDay())}, ${there.getUTCDate()} ${names('January February March April May June July August September October November December', there.getUTCMonth())}, ${clock(`${there.getUTCHours()}:00`)}`;
};

// A pin from Google Maps, also inside a shared text. Other addresses are refused: the bakery opens this link.
const MAP_LINK = /https:\/\/(?:maps\.app\.goo\.gl\/[\w-]+|goo\.gl\/maps\/[\w-]+|(?:www\.)?google\.com(?:\.pk)?\/maps[/?@][\w\-.~:/?#@!$&()*+,;=%]*|maps\.google\.com\/(?:maps)?\?[\w\-.~:/?@!$&()*+,;=%]*)/;
const readMapLink = (text) => { const link = MAP_LINK.exec(String(text || ''))?.[0] || ''; return link.length <= 500 ? link : ''; };

export { areasOf, clock, closedOn, closedText, customLead, dayLimit, daysAhead, earliestText, feeFor, findArea, hoursNeeded, isCustomLine, isEventLine, isTooSoon, leadHours, MAX_DAYS, MAX_LEAD, productLead, readMapLink, readTime, slotsOf, typedTimeProblem, USUAL };
