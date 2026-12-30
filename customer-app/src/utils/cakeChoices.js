// What a customer chooses for a cake: weight, flavour and the words on it. The server checks the
// weight and the flavour again: keep `flavourChoicesOf` in step with functions/orders.js.
import { servingsOf } from './cakePlan.js';
import { sameName, uniqueNames } from './occasions.js';
import { isCake } from './pricing.js';
import { perUnit, soldByWeight, unitOf } from './units.js';

export const WEIGHTS = [1, 1.5, 2, 3, 5]; // lb, on the website
export const MIN_POUNDS = 0.5;
export const MAX_POUNDS = 100;
export const MESSAGE_MAX = 50; // letters that fit on a cake

// "2lb" -> 2. NaN when it is not a weight that can be ordered.
export const poundsOf = (size) => {
  const pounds = Number(/^\s*(\d+(?:\.\d+)?)\s*(?:lbs?)?\s*$/i.exec(String(size ?? ''))?.[1]);
  return pounds >= MIN_POUNDS && pounds <= MAX_POUNDS ? pounds : NaN;
};

const range = (from, to) => (Math.round(from) === Math.round(to) ? String(Math.round(to)) : `${Math.round(from)} to ${Math.round(to)}`);
// 1.5 -> "6 to 9 people"
export const servingsFor = (pounds, settings) => { const { from, to } = servingsOf(settings); return `${range(from * pounds, to * pounds)} people`; };
// People for one pound: "4 to 6"
export const perPound = (settings) => { const { from, to } = servingsOf(settings); return range(from, to); };

// Letters as a person counts them, also in Urdu and with an emoji
export const lettersIn = (text) => [...String(text ?? '')].length;

// The flavours or fillings of which the customer picks one. One alone is no choice.
export const flavourChoicesOf = (product) => { const names = uniqueNames(product?.flavourChoices); return names.length > 1 ? names : []; };
// What an order line says when nothing was chosen
export const NOT_CHOSEN = 'Not chosen, please ask';
export const chosenFlavour = (flavor) => (['', 'Standard', NOT_CHOSEN].includes(String(flavor ?? '').trim()) ? '' : String(flavor).trim());
export const isFlavour = (product, flavor) => { const choices = flavourChoicesOf(product); return !flavor || choices.length === 0 || choices.some((name) => sameName(name, flavor)); };

const many = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
// "2 cakes x 3 lb each", "3 boxes, 6 pieces in each", "2 dozen (24 pieces)", "4 pieces"
export const amountWords = (product, quantity, pounds) => {
  const cake = isCake(product?.category);
  if (soldByWeight(product)) return `${many(quantity, cake ? 'cake' : 'pack')} ${quantity === 1 ? 'of' : 'x'} ${pounds} lb${quantity === 1 ? '' : ' each'}`;
  const unit = unitOf(product);
  if (unit === 'dozen') return `${quantity} dozen (${quantity * 12} pieces)`;
  if (unit === 'box') return `${quantity} ${quantity === 1 ? 'box' : 'boxes'}${/ of \d/.test(perUnit(product)) ? `, ${Number(product.unitCount)} pieces in each` : ''}`;
  return many(quantity, cake ? 'cake' : 'piece');
};
