import { collection, doc, getDoc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase/config';
import { buildCustomOrderProduct, getRequestDisplayData } from '../utils/customOrder';
import { parsePrice, todayString } from '../utils/format';
import { hasAccount, orderCode } from '../utils/orderStatus';
import { advanceFor } from '../utils/pricing';
import { notifyCustomer, sendBakeryMessage } from './chat';
import { addHistory } from './orders';

const shortId = (order) => `#${orderCode(order)}`;

// Returns the first problem with the form, or null when it can be submitted
export const checkConversion = (form) => {
  if (parsePrice(form.price) === null) return 'Please enter a final price above 0.';
  if (!form.date) return 'Please select a delivery date.';
  if (form.date < todayString()) return 'The delivery date cannot be in the past.';
  if (form.fulfillment === 'delivery') {
    if (!form.address.trim()) return 'Please enter a delivery address.';
    const fee = Number(form.deliveryCharges || 0);
    if (!Number.isFinite(fee) || fee < 0) return 'Please enter a valid delivery charge.';
  }
  return null;
};

// Turn a custom request into an order. Returns the new order ID. The order keeps the number
// and the source of the request. `person` is the signed-in account { uid, name }.
export const convertRequest = async (request, form, person) => {
  const problem = checkConversion(form);
  if (problem) throw new Error(problem);

  const requestRef = doc(db, 'customOrders', request.id);
  const latest = await getDoc(requestRef);
  if (!latest.exists()) throw new Error('This request no longer exists.');
  if (latest.data().convertedOrderId) {
    throw new Error(`This request has already been converted to order ${shortId({ orderNumber: latest.data().orderNumber, id: latest.data().convertedOrderId })}.`);
  }

  const isPickup = form.fulfillment === 'pickup';
  const price = parsePrice(form.price);
  const deliveryFee = isPickup ? 0 : Math.round(Number(form.deliveryCharges || 0));
  const orderRef = doc(collection(db, 'orders'));

  const settings = (await getDoc(doc(db, 'settings', 'global'))).data();
  const advanceRequired = advanceFor(settings, price + deliveryFee, true);

  // Both changes are saved together, so a request can never lose its order
  const batch = writeBatch(db);
  const lastChange = addHistory(batch, orderRef, person, { action: 'created', from: '', to: 'confirmed' });
  const origin = Object.fromEntries(['orderNumber', 'source', 'claimedPlatform', 'appVersion', 'campaign', 'confirmBy']
    .filter(key => latest.data()[key] !== undefined).map(key => [key, latest.data()[key]]));
  batch.set(orderRef, {
    ...origin,
    lastChange,
    openedAt: serverTimestamp(),
    openedBy: person.uid,
    userId: request.userId || 'guest',
    userName: request.userName || 'Customer',
    userPhone: request.userPhone || '',
    products: [buildCustomOrderProduct(request, price, form.weight)],
    fulfillmentType: form.fulfillment,
    deliveryAddress: isPickup ? 'Bakery Pickup' : form.address.trim(),
    deliveryCity: isPickup ? 'Bakery Pickup' : form.city.trim(),
    deliveryDate: form.date,
    deliveryTime: form.timeSlot.trim(),
    deliveryFee,
    totalAmount: price + deliveryFee,
    advancePaid: 0,
    advanceRequired,
    paymentMethod: form.paymentMethod,
    status: 'confirmed',
    isCustom: true,
    customOrderId: request.id,
    bakeryNotes: form.notes.trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  batch.update(requestRef, { status: 'confirmed', convertedOrderId: orderRef.id });
  await batch.commit();

  if (hasAccount(request)) {
    // The order exists from here on: a failed message must not look like a failed order
    const results = await Promise.allSettled([
      sendBakeryMessage(
        request.userId,
        `🎉 Custom cake request has been approved and confirmed as Order ${shortId({ ...origin, id: orderRef.id })}!\nDelivery/Collection Date: ${form.date} (${form.timeSlot})${advanceRequired > 0 ? `\nAdvance to pay before we start: PKR ${advanceRequired.toLocaleString()}\n${settings?.paymentAccounts || 'We tell you our payment account here in the chat.'}` : ''}`,
        { preview: '🎉 Custom order confirmed!', userName: request.userName }
      ),
      notifyCustomer(request.userId, {
        title: 'Custom Cake Order Confirmed! 🎉',
        body: `Your custom cake request ${shortId(request)} has been converted into a confirmed order. Delivery date: ${form.date}.`,
        type: 'order',
        orderId: orderRef.id
      })
    ]);
    results.filter(r => r.status === 'rejected').forEach(r => console.error('Order created, but the customer was not told:', r.reason));
  }
  return orderRef.id;
};

// Send a price to the customer. Returns the whole-rupee price that was saved.
export const sendQuote = async (request, value) => {
  const price = parsePrice(value);
  if (price === null) throw new Error('Please enter a valid price above 0.');
  const { weight, flavor } = getRequestDisplayData(request);

  await updateDoc(doc(db, 'customOrders', request.id), { quotePrice: price, status: 'quote_sent' });
  if (!hasAccount(request)) return price; // a guest has no chat: the bakery sends it on WhatsApp
  await sendBakeryMessage(
    request.userId,
    `💰 Custom Cake Quotation:\n- Weight: ${weight}\n- Flavour: ${flavor}\n- Quote Price: PKR ${price.toLocaleString()}\nLet me know if you would like to proceed!`,
    { preview: `💰 Quote: PKR ${price.toLocaleString()}`, userName: request.userName }
  );
  await notifyCustomer(request.userId, {
    title: 'Custom Cake Quote Sent! 💰',
    body: `We have sent a quotation of PKR ${price.toLocaleString()} for request ${shortId(request)}. Check details in chat!`,
    type: 'chat'
  }).catch((error) => console.error('Quote sent, but not the notification:', error));
  return price;
};
