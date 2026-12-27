const functions = require('firebase-functions');
const admin = require('firebase-admin');
const { FieldValue } = require('firebase-admin/firestore');

const { createAccountApi } = require('./account');
const { createOrderApi } = require('./orders');
const { checkTotal } = require('./orderTotals');
const { createProblemApi } = require('./problems');
const { buildPushMessages, goneTokens, wantsPush } = require('./push');

admin.initializeApp();

// Mumbai, next to the database. Keep the same as FUNCTIONS_REGION in environments.js
const here = functions.region('asia-south1');

const orders = createOrderApi({
  db: admin.firestore(),
  FieldValue,
  HttpsError: functions.https.HttpsError,
});

/**
 * Orders and custom cake requests from the website, the app and the admin panel.
 * See orders.js. Direct saving from old app versions is still allowed in firestore.rules.
 */
exports.placeOrder = here.https.onCall(orders.placeOrder);
exports.requestCustomOrder = here.https.onCall(orders.requestCustomOrder);
exports.trackOrder = here.https.onCall(orders.trackOrder);

/** "Delete my account" in the app and on the website. See account.js. */
const accounts = createAccountApi({ db: admin.firestore(), auth: admin.auth(), HttpsError: functions.https.HttpsError });
exports.deleteAccount = here.runWith({ timeoutSeconds: 300 }).https.onCall(accounts.deleteAccount);
exports.finishDeletedOrder = here.firestore
  .document('orders/{orderId}')
  .onUpdate((change) => accounts.finishOrder(change.after.ref, change.after.data()));

/** Crashes and errors of the app, without personal data. See problems.js. */
const problems = createProblemApi({ db: admin.firestore(), FieldValue, HttpsError: functions.https.HttpsError });
exports.reportProblem = here.https.onCall(problems.reportProblem);

/**
 * Helper to send messages via Expo Push API
 */
async function sendExpoPushMessages(messages) {
  if (!messages || messages.length === 0) return [];
  const gone = [];

  // Expo API allows a maximum of 100 messages per request
  const chunks = [];
  for (let i = 0; i < messages.length; i += 100) {
    chunks.push(messages.slice(i, i + 100));
  }

  for (const chunk of chunks) {
    try {
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(chunk),
      });
      
      const data = await response.json();
      const failed = (Array.isArray(data?.data) ? data.data : []).filter((ticket) => ticket.status === 'error');
      if (!Array.isArray(data?.data) || failed.length > 0) console.warn('Expo push problems:', JSON.stringify(data?.errors || failed.map((ticket) => ticket.details?.error)));
      gone.push(...goneTokens(chunk, data));
    } catch (error) {
      console.error('Error sending Expo push messages:', error);
    }
  }
  return gone;
}
// The app was removed from these phones
const forgetTokens = (tokens) => Promise.all(tokens.map(async (token) => {
  const users = await admin.firestore().collection('users').where('pushToken', '==', token).get();
  await Promise.all(users.docs.map((user) => user.ref.update({ pushToken: null })));
}));

/**
 * Sends the push message for every new document in the 'notifications' collection.
 *
 * This is the only place that sends push messages. The admin panel already saves a
 * notification when the status of an order changes, so a second trigger on the order
 * would send every update twice.
 */
exports.broadcastNotification = here.firestore
  .document('notifications/{notificationId}')
  .onCreate(async (snap) => {
    const data = snap.data();
    if (data.sent) {
      return null;
    }

    try {
      const tokens = await getPushTokens(data);
      const messages = buildPushMessages(data, tokens);
      if (messages.length === 0) {
        return snap.ref.update({ sent: true, error: 'No tokens found' });
      }

      const gone = await sendExpoPushMessages(messages);
      await forgetTokens(gone).catch((error) => console.error('Old push tokens were not removed:', error));

      // Update the document to mark it as sent
      return snap.ref.update({ sent: true, sentAt: FieldValue.serverTimestamp() });
    } catch (error) {
      console.error('Error sending notification:', error);
      return snap.ref.update({ sent: false, error: error.message });
    }
  });

// 'all' means every customer; 'admin' is only shown in the admin panel
async function getPushTokens(notification) {
  const { userId } = notification;
  const users = admin.firestore().collection('users');
  if (userId === 'all') {
    const snapshot = await users.get();
    return snapshot.docs.map((doc) => doc.data()).filter((user) => wantsPush(user, notification)).map((user) => user.pushToken);
  }
  if (!userId || userId === 'admin' || ['guest', 'deleted'].includes(userId)) return [];
  const doc = await users.doc(userId).get();
  return doc.exists && wantsPush(doc.data(), notification) ? [doc.data().pushToken] : [];
}

/**
 * Older app versions save the order themselves, with a total calculated on the phone, where
 * it can be changed. Give such an order a number, compare the total with the menu and mark
 * the order when it does not match. Orders from placeOrder already have both.
 */
exports.checkOrderTotal = here.firestore
  .document('orders/{orderId}')
  .onCreate(async (snap) => {
    const order = snap.data();
    if (!order.orderNumber) await orders.numberOrder(snap.ref);
    if (order.source) return null; // priced by placeOrder
    // Orders made from a custom request have a price agreed with the bakery
    if (order.customOrderId) return null;

    const ids = [...new Set((order.products || []).map((item) => item.productId).filter(Boolean))];
    const products = {};
    await Promise.all(ids.map(async (id) => {
      const doc = await admin.firestore().collection('products').doc(String(id)).get();
      if (doc.exists) products[id] = doc.data();
    }));

    const result = checkTotal(order, products);
    if (result.matches) return null;
    console.warn(`Order ${snap.id}: total ${order.totalAmount}, expected ${result.expectedTotal}`);
    return snap.ref.update({ totalMismatch: true, expectedTotal: result.expectedTotal });
  });

/**
 * Stripe Payment Intent Creation
 */
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || 'YOUR_STRIPE_SECRET_KEY');

exports.createPaymentIntent = here.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be logged in.');
  }

  const amount = data.amount; // amount in smallest currency unit (e.g. cents)
  
  if (!Number.isInteger(amount) || amount < 1) {
    throw new functions.https.HttpsError('invalid-argument', 'Amount must be greater than 0.');
  }

  try {
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amount,
      currency: 'pkr',
      automatic_payment_methods: {
        enabled: true,
      },
    });

    return {
      clientSecret: paymentIntent.client_secret,
    };
  } catch (error) {
    console.error('Stripe Error:', error);
    throw new functions.https.HttpsError('internal', 'Unable to create payment intent.');
  }
});

