// Sentences about delivery, preparation time and ingredients, made from what the owner has
// entered. The app and the website show the same ones.
import { DELIVERY_CHARGES } from '../constants/orderConstants.js';
import { areasOf, customLead, leadHours } from './delivery.js';

export const rupees = (amount) => `PKR ${Math.round(Number(amount) || 0).toLocaleString('en-US')}`;
// 24 -> "24 hours", 72 -> "3 days"
export const hoursText = (hours) => (hours >= 48 && hours % 24 === 0 ? `${hours / 24} days` : `${hours} ${hours === 1 ? 'hour' : 'hours'}`);

export const areaPrice = ({ fee, freeAbove }) => (fee === 0 ? 'free' : `${rupees(fee)}${freeAbove > 0 ? `, free from ${rupees(freeAbove)}` : ''}`);
export const deliveryWords = (settings) => {
  const fees = areasOf(settings).map(({ fee }) => fee);
  if (fees.length === 0) return `Delivery is ${rupees(DELIVERY_CHARGES.base)}, free from ${rupees(DELIVERY_CHARGES.freeAbove)}.`;
  const [least, most] = [Math.min(...fees), Math.max(...fees)];
  return least === most ? `Delivery is ${rupees(most)}.` : `Delivery is ${rupees(least)} to ${rupees(most)}, depending on your area.`;
};
export const customWords = (settings) => {
  const hours = customLead(settings);
  return hours > 0 ? `Custom cakes need at least ${hoursText(hours)}.` : 'Please ask for custom cakes as early as you can.';
};

// The common food allergens the owner can tick for a product
export const ALLERGENS = ['Milk', 'Egg', 'Wheat (gluten)', 'Nuts', 'Peanuts', 'Soy', 'Sesame'];
// Only what the owner has filled in: an empty field is never shown as "free of".
export const foodFacts = (product) => {
  const allergens = (Array.isArray(product?.allergens) ? product.allergens : []).filter((name) => ALLERGENS.includes(name));
  const hours = leadHours(product?.leadHours);
  return {
    badges: [product?.eggless === true && !allergens.includes('Egg') && 'Eggless', product?.halal === true && 'Halal ingredients'].filter(Boolean),
    ingredients: String(product?.ingredients || '').trim(),
    contains: allergens.join(', '),
    lead: hours > 0 ? `Please order at least ${hoursText(hours)} ahead.` : '',
  };
};
export const ALLERGY_HINT = 'Do you have an allergy? Please ask us before you order. Everything is made in one kitchen.';
