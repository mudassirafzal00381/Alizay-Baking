// "Delete my account" in the app and on the website. Deletes the login and everything that says
// who the customer is. Of an order only the bill stays, without a name: the tax laws ask a shop
// to keep its records for six years (Sales Tax Act 1990 s. 24, Income Tax Ordinance 2001 s. 174;
// fbr.gov.pk, read on 26 December 2026).
const { normalizePhone } = require('./orders');

const LOGIN_MINUTES = 10; // somebody who finds an open phone must not be able to delete the account
const FINISHED = ['delivered', 'cancelled', 'rejected'];
const NAME = 'Deleted customer';

// Only what a bill needs. A list of what stays, so that a new field can never be forgotten.
const ORDER_FIELDS = ['orderNumber', 'source', 'claimedPlatform', 'channel', 'appVersion', 'fulfillmentType', 'deliveryArea', 'slot', 'deliveryDate', 'paymentMethod',
  'subtotal', 'deliveryFee', 'discount', 'totalAmount', 'expectedTotal', 'totalMismatch', 'advancePaid', 'moneyHeld', 'refunded', 'advanceRequired', 'isCustom', 'status', 'createdAt',
  'updatedAt', 'openedAt', 'openedBy', 'lastChange'];
const LINE_FIELDS = ['productId', 'productName', 'productCategory', 'productPrice', 'originalPrice', 'unitPrice', 'discount', 'quantity', 'isCake', 'weight', 'sizeMultiplier'];
const pick = (from, fields) => Object.fromEntries(fields.filter((key) => from?.[key] !== undefined).map((key) => [key, from[key]]));

const billOnly = (order) => ({
  ...pick(order, ORDER_FIELDS),
  products: (Array.isArray(order.products) ? order.products : []).map((line) => ({ ...pick(line, LINE_FIELDS), customization: pick(line?.customization, ['size', 'weight']) })),
  userId: 'deleted',
  userName: NAME,
  userPhone: '',
});

const inSteps = async (items, work, size = 20) => {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(work));
};

// `db` and `auth` come from firebase-admin; `HttpsError` from firebase-functions
const createAccountApi = ({ db, auth, HttpsError, clock = () => new Date() }) => {
  const refuse = (code, message, details) => { throw new HttpsError(code, message, details); };

  const deleteAccount = async (data, context) => {
    if (!context.auth) refuse('unauthenticated', 'Please log in first.');
    if (data?.confirm !== 'delete' || Object.keys(data).length !== 1) refuse('invalid-argument', 'Please confirm that you want to delete your account.');
    const { uid, token = {} } = context.auth;
    if (!(clock().getTime() - Number(token.auth_time) * 1000 < LOGIN_MINUTES * 60000)) {
      refuse('failed-precondition', 'To protect your account, please log in again and then delete it.', { reason: 'login-again' });
    }
    const userRef = db.collection('users').doc(uid);
    const profile = (await userRef.get()).data();
    if (typeof profile?.role === 'string' && ['owner', 'admin', 'staff'].includes(profile.role.trim().toLowerCase())) {
      refuse('permission-denied', 'This account belongs to the bakery team. Only the owner can remove it, in the admin panel.');
    }
    const mine = async (name, field = 'userId', value = uid) => (await db.collection(name).where(field, '==', value).get()).docs;

    // First the profile: without it no new order can be made while the rest is deleted.
    // The login goes last, so that after a problem the customer can try again.
    await db.recursiveDelete(userRef);

    // An order that is being baked still needs an address; finishOrder below removes it afterwards
    // Somebody who proved the number with a code also owns the orders that a guest made with it
    const phone = normalizePhone(token.phone_number);
    const asGuest = async (name) => (phone ? (await mine(name, 'userPhone', phone)).filter((item) => item.data().userId === 'guest' && item.data().confirmBy) : []);
    const orders = [...await mine('orders'), ...await asGuest('orders')];
    await inSteps(orders, async (order) => {
      const lines = await order.ref.collection('history').where('by', 'in', [uid, 'guest']).get();
      await inSteps(lines.docs, (line) => line.ref.update({ by: 'deleted', byName: NAME }));
      if (FINISHED.includes(order.data().status)) await order.ref.set(billOnly(order.data()));
      else await order.ref.update({ userId: 'deleted', userEmail: '', accountDeleted: true });
    });
    const requests = [...await mine('customOrders'), ...await asGuest('customOrders')];
    await inSteps(requests, async (request) => {
      await inSteps(await mine('notifications', 'customCakeId', request.id), (item) => item.ref.delete());
      await request.ref.delete();
    });
    await db.recursiveDelete(db.collection('chats').doc(`chat_${uid}`));
    for (const name of ['favorites', 'notifications', 'reviews']) await inSteps(await mine(name), (item) => item.ref.delete());

    for (const name of ['writeCounts', 'muted']) await db.collection(name).doc(uid).delete();

    await auth.deleteUser(uid).catch((error) => { if (error.code !== 'auth/user-not-found') throw error; });
    return { deleted: true, openOrders: orders.filter((order) => !FINISHED.includes(order.data().status)).length };
  };

  // The last order of a deleted account has been delivered or cancelled
  const finishOrder = async (ref, order) => {
    if (!order?.accountDeleted || !FINISHED.includes(order.status)) return false;
    await ref.set(billOnly(order));
    return true;
  };

  return { deleteAccount, finishOrder };
};

module.exports = { createAccountApi };
