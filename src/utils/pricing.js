import { isCake, toNumber } from './format';

// The total shown while the bakery types in an order. The server calculates it again and
// refuses a different total. Keep in step with functions/orderTotals.js (a test compares them).
export const DELIVERY = { base: 150, freeAbove: 3000 };

const getDiscount = (value) => {
  const discount = toNumber(value);
  return discount > 0 && discount <= 100 ? discount : 0;
};

export const lineTotal = (product, size, quantity) => {
  const pounds = isCake(product.category) ? parseFloat(size) || 1 : 1;
  return Math.round(toNumber(product.price) * pounds * (1 - getDiscount(product.discount) / 100) * quantity);
};

export const deliveryFeeFor = (subtotal, fulfillmentType) =>
  (fulfillmentType === 'pickup' || subtotal >= DELIVERY.freeAbove ? 0 : DELIVERY.base);

// How much has to be paid before the bakery starts, set by the owner in Settings.
// Keep in step with functions/orderTotals.js (a test compares them).
export const advanceFor = (settings, total, isCustom = false) => {
  const from = toNumber(settings?.advanceFrom);
  const asked = (isCustom && settings?.advanceForCustom === true) || (from > 0 && total >= from);
  const percent = toNumber(settings?.advancePercent);
  return asked && percent > 0 && percent <= 100 ? Math.ceil(total * percent / 100) : 0;
};
