import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase/config';
import { soldByWeight } from '../../customer-app/src/utils/units.js';
import { parsePrice } from '../utils/format';
import { feeFor, slotsOf } from '../../customer-app/src/utils/delivery.js';
import { lineTotal } from '../utils/pricing';

const isWhole = (value, max) => /^\d+$/.test(String(value).trim()) && Number(value) >= 1 && Number(value) <= max;

// Total of the form, or null while something is missing
export const getFormTotal = (form, products, settings) => {
  let subtotal = 0;
  for (const item of form.items) {
    if (!isWhole(item.quantity, 100)) return null;
    if (item.productId === 'custom') {
      const price = parsePrice(item.price);
      if (price === null) return null;
      subtotal += price * Number(item.quantity);
    } else {
      const product = products.find(({ id }) => id === item.productId);
      if (!product || (soldByWeight(product) && !(Number(item.pounds) > 0))) return null;
      subtotal += lineTotal(product, `${Number(item.pounds)}lb`, Number(item.quantity));
    }
  }
  const deliveryFee = feeFor(settings, subtotal, form.fulfillmentType, form.deliveryArea);
  return { subtotal, deliveryFee, total: subtotal + deliveryFee };
};

// Returns the first problem with the form, or null. The server checks everything again.
export const checkManualOrder = (form, products, today) => {
  if (!form.channel) return 'Please choose where this order came from: WhatsApp, Phone or Walk-in.';
  if (!form.userName.trim()) return 'Please enter the name of the customer.';
  if (!form.userPhone.trim() && form.channel !== 'walk_in') return 'Please enter the mobile number of the customer.';
  if (form.items.some(item => !item.productId)) return 'Please choose a product for every item.';
  if (form.items.some(item => item.productId === 'custom' && !item.name.trim())) return 'Please enter a name for the special item.';
  if (!getFormTotal(form, products)) return 'Please check quantity, weight and price of the items.';
  if (form.fulfillmentType === 'delivery' && (!form.deliveryAddress.trim() || !form.deliveryCity.trim())) return 'Please enter the delivery address and city.';
  if (!form.deliveryDate) return 'Please choose a date.';
  if (form.deliveryDate < today) return 'The date cannot be in the past.';
  if (!form.slot && !form.deliveryTime.trim()) return 'Please enter a time.';
  return null;
};

const toItem = (item, products) => {
  const customization = { message: item.message.trim() };
  if (item.productId === 'custom') {
    return { name: item.name.trim(), price: parsePrice(item.price), quantity: Number(item.quantity), customization };
  }
  const product = products.find(({ id }) => id === item.productId);
  if (soldByWeight(product)) customization.size = `${Number(item.pounds)}lb`;
  return { productId: item.productId, quantity: Number(item.quantity), customization };
};

// The order as the server expects it
export const buildManualOrder = (form, products, settings) => ({
  channel: form.channel,
  userName: form.userName.trim(),
  userPhone: form.userPhone.trim(),
  fulfillmentType: form.fulfillmentType,
  ...(form.fulfillmentType === 'delivery' ? { deliveryAddress: form.deliveryAddress.trim(), deliveryCity: form.deliveryCity.trim(), deliveryArea: form.deliveryArea, landmark: form.landmark.trim(), mapLink: form.mapLink.trim() } : {}),
  deliveryDate: form.deliveryDate,
  ...(form.slot ? { slot: form.slot } : { deliveryTime: form.deliveryTime.trim() }),
  specialInstructions: form.specialInstructions.trim(),
  bakeryNotes: form.bakeryNotes.trim(),
  paymentMethod: 'cod',
  items: form.items.map(item => toItem(item, products)),
  expectedTotal: getFormTotal(form, products, settings).total,
});

// The time slots with the number of orders they already have on that day
export const slotLoad = (settings, orders, date) => slotsOf(settings).map((slot) => ({
  ...slot, count: orders.filter((order) => order.deliveryDate === date && order.slot === slot.id && !['cancelled', 'rejected'].includes(order.status)).length,
}));

// The key makes one order of a double-click or a retry; see functions/orders.js
export const newOrderKey = () => crypto.randomUUID();

const REFUSALS = ['functions/invalid-argument', 'functions/failed-precondition', 'functions/permission-denied', 'functions/unauthenticated'];

export const placeManualOrder = async (order, key) => {
  try {
    return (await httpsCallable(functions, 'placeOrder')({ ...order, key })).data;
  } catch (error) {
    if (REFUSALS.includes(error.code)) throw new Error(error.message, { cause: error });
    console.error('Could not add the order:', error);
    throw new Error('No answer from the server. Check your internet and press the button again: the same order is never saved twice.', { cause: error });
  }
};
