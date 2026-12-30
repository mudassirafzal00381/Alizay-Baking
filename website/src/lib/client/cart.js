'use client';
// The cart lives in this browser. It keeps what was chosen, never what it costs: prices
// come from the menu each time (see `priceCart`), and the server checks them again.
import { areasOf, feeFor, findArea } from '../../../../customer-app/src/utils/delivery.js';
import { calculateCartTotals, getItemTotal } from '../../../../customer-app/src/utils/pricing.js';
import { soldByWeight } from '../../../../customer-app/src/utils/units.js';
import { newKey } from '../../../../customer-app/src/utils/orderKey.js';
import { createStore } from './store.js';

const isLine = (line) => line && typeof line === 'object' && typeof line.productId === 'string' && line.quantity > 0;
const store = createStore('alizay_cart', []);
const lines = (value) => (Array.isArray(value) ? value.filter(isLine) : []);

export const useCart = () => { const value = store.use(); return value && lines(value); };
export const readCart = () => lines(store.read());
export const clearCart = () => store.write([]);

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
export const removeLine = (lineId) => setQuantity(lineId, 0);

// Puts today's menu next to the cart. `areaMissing`: the delivery charge is not known yet.
export const priceCart = (cart, menu, fulfillmentType = 'delivery', settings = {}, area = '') => {
  const priced = cart.map((line) => {
    const product = menu[line.productId];
    const item = product && {
      productPrice: product.basePrice, discount: product.discount, quantity: line.quantity,
      sizeMultiplier: soldByWeight(product) ? parseFloat(line.customization?.size) || 1 : 1,
    };
    return { ...line, product, sum: item && getItemTotal(item), item, available: Boolean(product?.inStock) };
  });
  const { subtotal } = calculateCartTotals(priced.filter((line) => line.available).map((line) => line.item));
  const areaMissing = fulfillmentType !== 'pickup' && areasOf(settings).length > 0 && !findArea(settings, area);
  const fee = areaMissing ? 0 : feeFor(settings, subtotal, fulfillmentType, area);
  return { lines: priced, subtotal, deliveryFee: fee, areaMissing, total: subtotal + fee, count: cart.reduce((sum, line) => sum + line.quantity, 0), soldOut: priced.filter((line) => !line.available) };
};

