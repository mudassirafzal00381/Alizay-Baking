// Sentences about delivery, preparation time and ingredients, made from what the owner has
// entered. The app and the website show the same ones.
import { areasOf, customLead, productLead } from './delivery.js';
import { isCake, oneFee } from './pricing.js';

export const rupees = (amount) => `PKR ${Math.round(Number(amount) || 0).toLocaleString('en-US')}`;
// 24 -> "24 hours", 72 -> "3 days"
export const hoursText = (hours) => (hours >= 48 && hours % 24 === 0 ? `${hours / 24} days` : `${hours} ${hours === 1 ? 'hour' : 'hours'}`);

export const areaPrice = ({ fee, freeAbove }) => (fee === 0 ? 'free' : `${rupees(fee)}${freeAbove > 0 ? `, free from ${rupees(freeAbove)}` : ''}`);
export const deliveryWords = (settings) => {
  const fees = areasOf(settings).map(({ fee }) => fee);
  if (fees.length === 0) return `Delivery is ${areaPrice(oneFee(settings))}.`;
  const [least, most] = [Math.min(...fees), Math.max(...fees)];
  return least === most ? `Delivery is ${rupees(most)}.` : `Delivery is ${rupees(least)} to ${rupees(most)}, depending on your area.`;
};
export const customWords = (settings) => {
  const hours = customLead(settings);
  return `Custom cakes need at least ${hoursText(hours)}.`;
};

// The common food allergens the owner can tick for a product
export const ALLERGENS = ['Milk', 'Egg', 'Wheat (gluten)', 'Nuts', 'Peanuts', 'Soy', 'Sesame'];
// Shown wherever the bakery has not told us: nothing about food is ever guessed
export const PLEASE_ASK = 'Please ask us before ordering';
export const CAKE_STORAGE = 'Keep a cream cake in the fridge until you serve it, and do not leave it out for more than 2 hours, less on a hot day. Keep fondant dry and out of the sun.';
const SUGAR_FREE = { yes: 'Yes', order: 'On order, please ask us first', no: 'No' };
export const SUGAR_CHOICES = Object.keys(SUGAR_FREE);

// What the owner still has to fill in for a product
export const missingFacts = (product) => [
  product?.allergensChecked !== true && 'allergens',
  !String(product?.ingredients || '').trim() && 'ingredients',
  !SUGAR_FREE[product?.sugarFree] && 'sugar-free',
  !String(product?.storage || '').trim() && !isCake(product?.category) && 'storage',
  !(Array.isArray(product?.flavours) && product.flavours.length > 0) && 'flavour',
].filter(Boolean);

// Only what the owner has filled in: an empty field is never shown as "free of". What is not
// ticked is only "not in the recipe" after the owner has said that the whole recipe was checked.
export const foodFacts = (product, settings) => {
  const allergens = (Array.isArray(product?.allergens) ? product.allergens : []).filter((name) => ALLERGENS.includes(name));
  const hours = productLead(settings, product);
  const eggless = product?.eggless === true && !allergens.includes('Egg');
  const other = ALLERGENS.filter((name) => !allergens.includes(name) && !(name === 'Egg' && eggless));
  const checked = product?.allergensChecked === true;
  return {
    badges: [eggless && 'Eggless', product?.sugarFree === 'yes' && 'Sugar-free', product?.halal === true && 'Halal ingredients'].filter(Boolean),
    ingredients: String(product?.ingredients || '').trim(),
    contains: allergens.join(', '),
    without: [eggless && 'Egg', ...(checked ? other : [])].filter(Boolean).join(', '),
    unknown: checked ? '' : other.join(', '), // the customer has to ask about these
    eggless: eggless ? 'Yes, made without egg' : isCake(product?.category) ? 'On order. Please write "eggless" in the note, or ask us first' : PLEASE_ASK,
    sugarFree: SUGAR_FREE[product?.sugarFree] || PLEASE_ASK,
    storage: String(product?.storage || '').trim() || (isCake(product?.category) ? CAKE_STORAGE : ''),
    lead: hours > 0 ? `Please order at least ${hoursText(hours)} ahead.` : '',
  };
};
export const CROSS_CONTACT = 'Everything is made in one kitchen, so traces of other ingredients are possible in every product.';
export const ALLERGY_HINT = 'Do you have an allergy? Please ask us before you order. Everything is made in one kitchen.';
