// Price helpers shared by the product, cart, checkout and order screens.
// Keep the rules in step with functions/orderTotals.js, which re-checks totals.

import { DELIVERY_CHARGES } from '../constants/orderConstants.js';

// Turn any saved price value into a safe number (missing or bad values become 0)
export const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

// Cakes are priced per pound; cupcakes ("cup cake" too) are priced per item
export const isCake = (category) => {
  const name = String(category || '').toLowerCase();
  return name.includes('cake') && !name.includes('cup');
};

// Read the pound number from a size like "2lb"
export const getMultiplier = (size) => {
  const parsed = parseFloat(size);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
};

// Discount is a percentage; anything outside 0-100 is ignored
export const getDiscount = (discount) => {
  const value = toNumber(discount);
  return value > 0 && value <= 100 ? value : 0;
};

// Price of one unit of a cart/order item after weight and discount
export const getItemUnitPrice = (item) => {
  const hasMultiplier = item.sizeMultiplier !== undefined && item.sizeMultiplier !== null;
  const base = toNumber(item.productPrice) * (hasMultiplier ? toNumber(item.sizeMultiplier) : 1);
  const upcharge = hasMultiplier ? 0 : toNumber(item.customization?.sizeUpcharge);
  return (base + upcharge) * (1 - getDiscount(item.discount) / 100);
};

// Price of a full cart/order line, in whole rupees
export const getItemTotal = (item) => Math.round(getItemUnitPrice(item) * toNumber(item.quantity));

// The one delivery price while there is no list of areas, from Settings. freeAbove 0 means: never free.
const amountOr = (value, usual) => (['', null, undefined].includes(value) || !Number.isFinite(Number(value)) ? usual : Math.max(0, Math.round(Number(value))));
export const oneFee = (settings) => ({ fee: amountOr(settings?.deliveryFee, DELIVERY_CHARGES.base), freeAbove: amountOr(settings?.deliveryFreeAbove, DELIVERY_CHARGES.freeAbove) });

// Subtotal and number of things. The delivery fee is added at the checkout (feeFor). Each line is rounded first so that the
// lines shown to the customer always add up to the bill.
export const calculateCartTotals = (items) => {
  const subtotal = items.reduce((sum, item) => sum + getItemTotal(item), 0);
  const itemCount = items.reduce((sum, item) => sum + toNumber(item.quantity), 0);
  return { subtotal, discount: 0, itemCount };
};

// How much has to be paid before the bakery starts, set by the owner in Settings.
// Keep in step with functions/orderTotals.js (a test compares them).
export const advanceFor = (settings, total, isCustom = false) => {
  const from = toNumber(settings?.advanceFrom);
  const asked = (isCustom && settings?.advanceForCustom !== false) || (from > 0 && total >= from);
  const percent = ['', null, undefined].includes(settings?.advancePercent) ? 50 : toNumber(settings.advancePercent);
  return asked && percent > 0 && percent <= 100 ? Math.ceil(total * percent / 100) : 0;
};

// The advance (deposit) of one order. "received" is only what the customer said; "confirmed" means
// that somebody of the bakery has seen the money in the account (functions/payments.js).
export const depositOf = (order) => {
  const [required, paid, total] = [order?.advanceRequired, order?.advancePaid, order?.totalAmount].map(toNumber);
  const open = Math.max(0, required - paid);
  return {
    required, open, balance: Math.max(0, total - Math.max(required, paid)),
    status: required <= 0 ? '' : open === 0 ? 'confirmed' : order.depositReportedAt || order.depositReported ? 'received' : 'pending',
  };
};
