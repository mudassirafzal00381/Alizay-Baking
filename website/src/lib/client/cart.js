'use client';
// The cart lives in this browser. It keeps what was chosen, never what it costs: prices
// come from the menu each time (see `priceCart`), and the server checks them again.
import { isFlavour, chosenFlavour, poundsOf } from '../../../../customer-app/src/utils/cakeChoices.js';
import { areasOf, feeFor, findArea } from '../../../../customer-app/src/utils/delivery.js';
import { calculateCartTotals, getItemTotal, oneFee } from '../../../../customer-app/src/utils/pricing.js';
import { soldByWeight } from '../../../../customer-app/src/utils/units.js';
import { newKey } from '../../../../customer-app/src/utils/orderKey.js';
import { createStore } from './store.js';

const isLine = (line) => Boolean(line) && typeof line === 'object' && typeof line.productId === 'string' && line.quantity > 0;
const store = createStore('alizay_cart', []);
// Carts from earlier versions of the website are still in people's browsers. Whatever is missing
// or damaged in a line is put right each time it is read.
const repair = (line, index) => ({
  ...line, lineId: line.lineId || `old-${index}`, quantity: Math.min(100, Math.max(1, Math.round(line.quantity))),
  customization: line.customization && typeof line.customization === 'object' ? line.customization : {},
});
const lines = (value) => (Array.isArray(value) ? value.filter(isLine).map(repair) : []);

export const useCart = () => { const value = store.use(); return value && lines(value); };
export const readCart = () => lines(store.read());

// Delivery or pickup, '' until the customer has chosen
const way = createStore('alizay_way', '');
const wayOf = (value) => (['delivery', 'pickup'].includes(value) ? value : '');
export const useWay = () => wayOf(way.use());
export const setWay = (value) => way.write(wayOf(value) || undefined);
export const clearCart = () => { store.write([]); way.write(undefined); };

const same = (a, b) => a.productId === b.productId && JSON.stringify(a.customization || {}) === JSON.stringify(b.customization || {});
export const addToCart = (line) => {
  const cart = readCart();
  const twin = cart.find((item) => same(item, line));
  store.write(twin
    ? cart.map((item) => (item === twin ? { ...item, quantity: Math.min(100, item.quantity + line.quantity) } : item))
    : [...cart, { ...line, lineId: newKey() }]);
};
export const setQuantity = (lineId, quantity) => store.write(readCart()
  .map((item) => (item.lineId === lineId ? { ...item, quantity: Math.min(100, quantity) } : item)).filter(isLine));
// Changes one line where it stands. When another line is now the same, the two become one.
export const updateLine = (lineId, line) => {
  const cart = readCart();
  const twin = cart.find((item) => item.lineId !== lineId && same(item, line));
  store.write(cart.filter((item) => item !== twin)
    .map((item) => (item.lineId === lineId ? { ...item, ...line, lineId, quantity: Math.min(100, line.quantity + (twin?.quantity || 0)) } : item)));
};
export const removeLine = (lineId) => setQuantity(lineId, 0);

// Why a line cannot be ordered as it is; '' when it can
const troubleOf = (line, product, byWeight) => (!product ? 'gone' : !product.inStock ? 'sold-out'
  : byWeight && line.customization?.size && !poundsOf(line.customization.size) ? 'weight'
    : !isFlavour(product, chosenFlavour(line.customization?.flavor)) ? 'flavour' : '');

// Puts today's menu next to the cart. `wayMissing`: nobody has chosen delivery or pickup, so
// nothing is added for delivery. `areaMissing`: the charge depends on an area that is not chosen.
// `forFree`: how much more has to be ordered for free delivery, 0 when there is none.
export const priceCart = (cart, menu, fulfillmentType = '', settings = {}, area = '') => {
  const priced = cart.map((line) => {
    const product = menu[line.productId];
    const byWeight = Boolean(product) && soldByWeight(product);
    const trouble = troubleOf(line, product, byWeight);
    const item = product && {
      productPrice: product.basePrice, discount: product.discount, quantity: line.quantity,
      sizeMultiplier: byWeight ? poundsOf(line.customization?.size) || 1 : 1,
    };
    return { ...line, product, sum: item && getItemTotal(item), item, trouble, available: !trouble };
  });
  const { subtotal } = calculateCartTotals(priced.filter((line) => line.available).map((line) => line.item));
  const wayMissing = !wayOf(fulfillmentType);
  const areaMissing = fulfillmentType === 'delivery' && areasOf(settings).length > 0 && !findArea(settings, area);
  const fee = areaMissing || wayMissing ? 0 : feeFor(settings, subtotal, fulfillmentType, area);
  const place = findArea(settings, area) || (areasOf(settings).length > 0 ? { fee: 0, freeAbove: 0 } : oneFee(settings));
  const forFree = fulfillmentType !== 'pickup' && place.fee > 0 && place.freeAbove > 0 && subtotal > 0 ? Math.max(0, place.freeAbove - subtotal) : 0;
  return { lines: priced, subtotal, deliveryFee: fee, areaMissing, wayMissing, forFree, total: subtotal + fee, count: cart.reduce((sum, line) => sum + line.quantity, 0), soldOut: priced.filter((line) => ['gone', 'sold-out'].includes(line.trouble)), unclear: priced.filter((line) => ['weight', 'flavour'].includes(line.trouble)) };
};

