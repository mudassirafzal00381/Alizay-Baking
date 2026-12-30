const functions = require('firebase-functions/v1');
const { applicationDefault, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');

const { createAccountApi } = require('./account');
const { createOrderApi } = require('./orders');
const { checkTotal } = require('./orderTotals');
const { createPaymentApi } = require('./payments');
const { createProblemApi } = require('./problems');
const { buildPushMessages, goneTokens, wantsPush } = require('./push');
const { createReviewApi } = require('./reviews');
const { createSpamGuard } = require('./spam');
const { createTeamApi } = require('./team');
const { createVisitApi } = require('./visits');
const { createWatch } = require('./watch');

initializeApp();
const db = getFirestore();
const auth = getAuth();
const { HttpsError } = functions.https;

// Mumbai, next to the database. Keep the same as FUNCTIONS_REGION in environments.js
const here = functions.region('asia-south1');
// App Check: only the real app, website and admin panel may call these. Off until all of them
// send a valid proof; see docs/SECURITY.md. Set in functions/.env before deploying.
const calls = here.runWith({ enforceAppCheck: process.env.REQUIRE_APP_CHECK === 'true', maxInstances: 20 }).https;

const orders = createOrderApi({ db, FieldValue, HttpsError });
const team = createTeamApi({ db, auth, FieldValue, HttpsError });

/** Every 15 minutes: is everything all right? See watch.js. SITE_URL is set in functions/.env. */
const listBackups = async () => {
  const { access_token: token } = await applicationDefault().getAccessToken();
  const answer = await fetch(`https://firestore.googleapis.com/v1/projects/${process.env.GCLOUD_PROJECT}/locations/-/backups`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) });
  if (!answer.ok) throw new Error(`Google answered ${answer.status}`); // 403: see docs/GO_LIVE.md
  return (await answer.json()).backups || [];
};
const watch = createWatch({ db, FieldValue, HttpsError, tellOwners: team.tellOwners, listBackups, siteUrl: process.env.SITE_URL });
exports.lookAfter = here.runWith({ timeoutSeconds: 120, maxInstances: 1 }).pubsub.schedule('every 15 minutes').onRun(() => watch.lookAfter().then(() => null));

/**
 * Orders and custom cake requests from the website, the app and the admin panel.
 * See orders.js. Direct saving from old app versions is still allowed in firestore.rules.
 */
exports.placeOrder = calls.onCall(watch.guard('orders', orders.placeOrder));
exports.requestCustomOrder = calls.onCall(watch.guard('orders', orders.requestCustomOrder));
exports.trackOrder = calls.onCall(orders.trackOrder);
exports.fullSlots = calls.onCall(orders.fullSlots);

/**
 * Anonymous daily counts of visits. The website asks without loading Firebase, so without App
 * Check: the numbers are a help, not a proof. Few instances, so that a flood stays cheap. See visits.js.
 */
const visits = createVisitApi({ db, FieldValue, HttpsError });
exports.countStep = here.runWith({ maxInstances: 3 }).https.onCall(visits.countStep);

/** Money that somebody of the bakery has seen in the real account. See payments.js. */
const payments = createPaymentApi({ db, FieldValue, HttpsError });
exports.confirmPayment = calls.onCall(watch.guard('payments', payments.confirmPayment));
exports.cancelPayment = calls.onCall(watch.guard('payments', payments.cancelPayment));
exports.refundPayment = calls.onCall(watch.guard('payments', payments.refundPayment));

/** New roles, logins on a new device, lost phones. See team.js. */
exports.reportLogin = calls.onCall(team.reportLogin);
exports.resetTwoStep = calls.onCall(team.resetTwoStep);
exports.watchAccess = here.firestore
  .document('users/{uid}')
  .onWrite((change, context) => team.watchAccess(context.eventId.replace(/\W/g, ''), context.params.uid, change.before.data(), change.after.data()));

/** Stops an account that floods the chat, reviews or favourites. See spam.js. */
const spam = createSpamGuard({
  db,
  tellOwners: (uid, count) => team.writeEvent(`flood_${uid}_${Date.now()}`, { type: 'flood', uid }, `A customer account wrote ${count} times in one hour and was stopped for an hour. Account: ${uid}`),
});
exports.countMessages = here.firestore
  .document('chats/{chatId}/messages/{messageId}')
  .onCreate((snap, context) => {
    const { senderId, text } = snap.data();
    // The welcome message is written by the app in the bakery's name
    return senderId !== 'admin' || /^Welcome /.test(text || '') ? spam.countWrite(context.params.chatId.replace(/^chat_/, '')) : null;
  });
exports.countReviews = here.firestore.document('reviews/{id}').onCreate((snap) => spam.countWrite(snap.data().userId));
exports.countFavorites = here.firestore.document('favorites/{id}').onCreate((snap) => spam.countWrite(snap.data().userId));

/** "Delete my account" in the app and on the website. See account.js. */
const accounts = createAccountApi({ db, auth, HttpsError });
exports.deleteAccount = here.runWith({ timeoutSeconds: 300, enforceAppCheck: process.env.REQUIRE_APP_CHECK === 'true' }).https.onCall(accounts.deleteAccount);
exports.finishDeletedOrder = here.firestore
  .document('orders/{orderId}')
  .onUpdate((change) => accounts.finishOrder(change.after.ref, change.after.data()));

/** Crashes and errors of the app, without personal data. See problems.js. */
const problems = createProblemApi({ db, FieldValue, HttpsError });
exports.reportProblem = calls.onCall(problems.reportProblem);

/** "Report" under a review in the app. See reviews.js. */
exports.reportReview = here.runWith({ enforceAppCheck: process.env.REQUIRE_APP_CHECK === 'true', maxInstances: 3 }).https.onCall(createReviewApi({ db, FieldValue, HttpsError }).reportReview);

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
  const users = await db.collection('users').where('pushToken', '==', token).get();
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
    // The customer may have deleted the notification in the meantime (code 5: not found)
    const note = (result) => snap.ref.update(result).catch((error) => { if (error.code !== 5) throw error; });

    try {
      const tokens = await getPushTokens(data);
      const messages = buildPushMessages(data, tokens);
      if (messages.length === 0) {
        return note({ sent: true, error: 'No tokens found' });
      }

      const gone = await sendExpoPushMessages(messages);
      await forgetTokens(gone).catch((error) => console.error('Old push tokens were not removed:', error));

      // Update the document to mark it as sent
      return note({ sent: true, sentAt: FieldValue.serverTimestamp() });
    } catch (error) {
      console.error('Error sending notification:', error);
      return note({ sent: false, error: error.message });
    }
  });

// 'all' means every customer; 'admin' is only shown in the admin panel
async function getPushTokens(notification) {
  const { userId } = notification;
  const users = db.collection('users');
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
    if (!order.customOrderId) await spam.countWrite(order.userId);
    // Orders made from a custom request have a price agreed with the bakery
    if (order.customOrderId) return null;

    const ids = [...new Set((order.products || []).map((item) => item.productId).filter(Boolean))];
    const products = {};
    await Promise.all(ids.map(async (id) => {
      const doc = await db.collection('products').doc(String(id)).get();
      if (doc.exists) products[id] = doc.data();
    }));

    const settings = (await db.collection('settings').doc('global').get()).data();
    const result = checkTotal(order, products, settings);
    if (result.matches) return null;
    console.warn(`Order ${snap.id}: total ${order.totalAmount}, expected ${result.expectedTotal}`);
    return snap.ref.update({ totalMismatch: true, expectedTotal: result.expectedTotal });
  });
