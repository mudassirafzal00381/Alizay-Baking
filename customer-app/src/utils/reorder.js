// "Order again": the same things from today's menu, with today's prices
import { getProductById } from '../firebase/productService';
import { isInStock } from './stock';
import { toNumber } from './pricing';

// A custom cake has its own price every time and is asked for in the cake builder
const fromMenu = (line) => line?.productId && line.productId !== 'custom_cake';
export const canOrderAgain = (order) => !order.isCustomRequest && (order.products || []).some(fromMenu);

// Returns { lines: [{ product, customization, quantity }], missing: [names] }
export const findAgain = async (order) => {
  const all = order.products || [];
  const products = {};
  await Promise.all([...new Set(all.filter(fromMenu).map((line) => line.productId))].map(async (id) => { products[id] = await getProductById(id); }));
  const isSold = (line) => fromMenu(line) && products[line.productId] && isInStock(products[line.productId]) && toNumber(products[line.productId].price) > 0;
  return {
    lines: all.filter(isSold).map((line) => ({ product: products[line.productId], customization: line.customization || {}, quantity: toNumber(line.quantity) || 1 })),
    missing: [...new Set(all.filter((line) => !isSold(line)).map((line) => line.productName || 'an item'))],
  };
};
