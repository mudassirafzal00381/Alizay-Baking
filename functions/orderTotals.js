// Works out what an order should cost, using the prices on the menu.
// Keep the rules in step with customer-app/src/utils/pricing.js and src/utils/pricing.js.
// The owner's choice of 30 December 2026: PKR 300 everywhere, never free. Used while Settings has nothing else.
const DELIVERY = { base: 300, freeAbove: 0 };

const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const isCake = (category) => {
  const name = String(category || '').toLowerCase();
  return name.includes('cake') && !name.includes('cup');
};

// What a price is for, as the bakery saved it. Without one: cakes by weight, the rest by the piece.
// Keep in step with customer-app/src/utils/units.js (a test compares them).
const UNITS = ['lb', 'piece', 'box', 'dozen'];
const unitOf = (product) => (UNITS.includes(product?.priceUnit) ? product.priceUnit : isCake(product?.category) ? 'lb' : 'piece');
const soldByWeight = (product) => unitOf(product) === 'lb';

const getDiscount = (value) => {
  const discount = toNumber(value);
  return discount > 0 && discount <= 100 ? discount : 0;
};

// Whole rupees for one line. The weight on the order is what will be baked, so it decides the price.
const lineTotal = (product, size, quantity) => {
  const pounds = soldByWeight(product) ? parseFloat(size) || 1 : 1;
  return Math.round(toNumber(product.price) * pounds * (1 - getDiscount(product.discount) / 100) * quantity);
};

// The one price while there is no list of areas. freeAbove 0 means: never free.
// Keep in step with customer-app/src/utils/pricing.js (a test compares them).
const amountOr = (value, usual) => (['', null, undefined].includes(value) || !Number.isFinite(Number(value)) ? usual : Math.max(0, Math.round(Number(value))));
const oneFee = (settings) => ({ fee: amountOr(settings?.deliveryFee, DELIVERY.base), freeAbove: amountOr(settings?.deliveryFreeAbove, DELIVERY.freeAbove) });
const deliveryFeeFor = (subtotal, fulfillmentType, settings) => {
  const { fee, freeAbove } = oneFee(settings);
  return fulfillmentType === 'pickup' || (freeAbove > 0 && subtotal >= freeAbove) ? 0 : fee;
};

// How much has to be paid before the bakery starts. The owner sets it in Settings (settings/global).
// Keep in step with customer-app/src/utils/pricing.js and src/utils/pricing.js.
const advanceFor = (settings, total, isCustom = false) => {
  const from = toNumber(settings?.advanceFrom);
  const asked = (isCustom && settings?.advanceForCustom !== false) || (from > 0 && total >= from);
  const percent = ['', null, undefined].includes(settings?.advancePercent) ? 50 : toNumber(settings.advancePercent);
  return asked && percent > 0 && percent <= 100 ? Math.ceil(total * percent / 100) : 0;
};

// `products` maps product IDs to menu products
const checkTotal = (order, products, settings) => {
  let subtotal = 0;
  for (const item of order.products || []) {
    const product = products[item.productId];
    const quantity = toNumber(item.quantity);
    if (!product || quantity < 1) return { matches: false, expectedTotal: 0 };
    subtotal += lineTotal(product, item.customization?.size, quantity);
  }
  const expectedTotal = subtotal + deliveryFeeFor(subtotal, order.fulfillmentType, settings);
  return { matches: Math.abs(toNumber(order.totalAmount) - expectedTotal) <= 1, expectedTotal };
};

module.exports = { DELIVERY, toNumber, isCake, unitOf, soldByWeight, getDiscount, lineTotal, oneFee, deliveryFeeFor, advanceFor, checkTotal };
