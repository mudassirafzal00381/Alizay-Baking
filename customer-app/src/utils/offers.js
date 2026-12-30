// Offers that the bakery enters in Settings: { title, items, price, from, until, terms }.
// Nothing here is made up: an offer without a price, dates or terms is not shown at all.
import { toNumber } from './pricing.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const text = (value) => String(value ?? '').trim();
// "Truffle cake 2 lb, 6 cupcakes" or one per line
export const offerItems = (items) => text(items).split(/\n|,(?!\d)/).map(text).filter(Boolean);

export const isCompleteOffer = (offer) => Boolean(text(offer?.title) && offerItems(offer?.items).length > 0 && toNumber(offer?.price) > 0 && text(offer?.terms)
  && DAY.test(offer?.from) && DAY.test(offer?.until) && offer.from <= offer.until);

// The day in Pakistan, which is always 5 hours ahead of UTC
export const pakistanDay = (now = Date.now()) => new Date(now + 5 * 3600000).toISOString().slice(0, 10);
// Both days belong to the offer. An offer of tomorrow is not announced: it could not be ordered yet.
export const activeOffers = (settings, now = Date.now()) => {
  const today = pakistanDay(now);
  return (Array.isArray(settings?.offers) ? settings.offers : []).filter((offer) => isCompleteOffer(offer) && offer.from <= today && today <= offer.until)
    .map((offer) => ({ title: text(offer.title), items: offerItems(offer.items), price: toNumber(offer.price), from: offer.from, until: offer.until, terms: text(offer.terms) }));
};
