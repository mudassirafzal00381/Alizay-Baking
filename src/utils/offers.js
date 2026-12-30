import { isCompleteOffer, offerItems } from '../../customer-app/src/utils/offers.js';
import { parsePrice } from './format';

// Check the offers in Settings and prepare them for saving. Customers see all of it, so all of it is needed.
export const prepareOffers = (rows) => {
  const offers = [];
  for (const row of rows) {
    const offer = { title: String(row.title || '').trim(), items: offerItems(row.items).join(', '), price: parsePrice(row.price), from: row.from || '', until: row.until || '', terms: String(row.terms || '').trim() };
    const name = offer.title ? `the offer "${offer.title}"` : 'every offer';
    if (!offer.title || !offer.items || !offer.terms) return { problem: `Please fill in the name, what is in it and the terms of ${name}.` };
    if (offer.price === null) return { problem: `Please enter a price above 0 for ${name}.` };
    if (!isCompleteOffer(offer)) return { problem: `Please enter the first and the last day of ${name}. The last day cannot be before the first.` };
    offers.push(offer);
  }
  return { data: { offers } };
};
