// What a price is for: one lb, one piece, a box of so many, or a dozen. The bakery chooses it for
// every product in the admin panel (`priceUnit`, and `unitCount` for a box). Used by the app, the
// website and the admin panel. Keep `soldByWeight` in step with functions/orderTotals.js.
import { isCake } from './pricing.js';

export const PRICE_UNITS = [['lb', 'Per lb'], ['piece', 'Per piece'], ['box', 'Per box'], ['dozen', 'Per dozen']];
export const MAX_IN_BOX = 200;
export const isBoxCount = (value) => Number.isInteger(Number(value)) && Number(value) >= 2 && Number(value) <= MAX_IN_BOX;

const isUnit = (value) => PRICE_UNITS.some(([unit]) => unit === value);

// Products saved before the unit existed: cakes by weight, everything else by the piece
export const unitOf = (product) => (isUnit(product?.priceUnit) ? product.priceUnit : isCake(product?.category) ? 'lb' : 'piece');
export const soldByWeight = (product) => unitOf(product) === 'lb';

// "per lb", "per piece", "per box of 6", "per dozen"
export const perUnit = (product) => {
  const unit = unitOf(product);
  return `per ${unit}${unit === 'box' && isBoxCount(product.unitCount) ? ` of ${Number(product.unitCount)}` : ''}`;
};

// The same for a line of an order. Older orders and prices agreed by the bakery do not say what
// the price is for, and then nothing is claimed.
export const linePerUnit = (line) => (isUnit(line?.priceUnit) ? perUnit(line) : line?.isCake === true ? 'per lb' : '');

// "box of 6" or "dozen" behind the name, so that nobody packs six instead of six boxes
export const packOf = (line) => (['box', 'dozen'].includes(line?.priceUnit) ? perUnit(line).slice(4) : '');

// The bakery's price list for custom cakes has only a name and a price. "2 Pound Cake" is the
// price of the whole cake; every other one is a price per lb.
export const tierUnit = (name) => {
  const pounds = /(\d+(?:\.\d+)?)\s*(?:pounds?|lbs?)\b/i.exec(String(name || ''))?.[1];
  return pounds && Number(pounds) !== 1 ? `for ${Number(pounds)} lb` : 'per lb';
};
