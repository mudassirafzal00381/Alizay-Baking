// Works out what an order should cost, using the prices on the menu.
// Keep the rules in step with customer-app/src/utils/pricing.js.
const DELIVERY = { base: 150, freeAbove: 3000 };

const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const isCake = (category) => {
  const name = String(category || '').toLowerCase();
  return name.includes('cake') && !name.includes('cup');
};

// `products` maps product IDs to menu products
exports.checkTotal = (order, products) => {
  let subtotal = 0;
  for (const item of order.products || []) {
    const product = products[item.productId];
    const quantity = toNumber(item.quantity);
    if (!product || quantity < 1) return { matches: false, expectedTotal: 0 };
    // The weight on the order is what will be baked, so it decides the price
    const pounds = isCake(product.category) ? parseFloat(item.customization?.size) || 1 : 1;
    const discount = toNumber(product.discount);
    const factor = discount > 0 && discount <= 100 ? 1 - discount / 100 : 1;
    subtotal += Math.round(toNumber(product.price) * pounds * factor * quantity);
  }
  const deliveryFee = order.fulfillmentType === 'pickup' || subtotal >= DELIVERY.freeAbove ? 0 : DELIVERY.base;
  const expectedTotal = subtotal + deliveryFee;
  return { matches: Math.abs(toNumber(order.totalAmount) - expectedTotal) <= 1, expectedTotal };
};
exports.DELIVERY = DELIVERY;
