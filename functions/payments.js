// The only place that can say "this money has arrived". A person of the bakery looks into the
// real bank or wallet account first; a screenshot of a customer proves nothing. Who confirmed it
// is saved, and a transaction ID that was used before is found.
const { fingerprint } = require('./limits');
const { roleOfLogin } = require('./team');
const { toNumber } = require('./orderTotals');

const METHODS = { cash: 'Cash', bank: 'Bank transfer', raast: 'Raast', jazzcash: 'JazzCash', easypaisa: 'Easypaisa' };

const createPaymentApi = ({ db, FieldValue, HttpsError }) => {
  const refuse = (message, code = 'invalid-argument', details) => { throw new HttpsError(code, message, details); };
  const onlyFields = (data, allowed) => {
    if (!data || typeof data !== 'object' || Object.keys(data).some((key) => !allowed.includes(key))) refuse('This payment could not be read.');
  };
  const orderOf = (id) => {
    if (typeof id !== 'string' || !id || id.includes('/') || id.length > 200) refuse('Please choose an order.');
    return db.collection('orders').doc(id);
  };
  const readTeam = async (tx, context) => {
    if (!context.auth) refuse('Please log in first.', 'unauthenticated');
    const { uid, token } = context.auth;
    const profile = (await tx.get(db.collection('users').doc(uid))).data();
    const role = roleOfLogin(profile, token, (await tx.get(db.collection('security').doc('config'))).data());
    if (!role) refuse('Only the bakery can confirm a payment.', 'permission-denied');
    return { uid, role, name: profile.name || 'No name' };
  };
  const writeHistory = (tx, orderRef, person, id, line) => tx.create(orderRef.collection('history').doc(id), {
    ...line, by: person.uid, byName: person.name, at: FieldValue.serverTimestamp(),
  });

  const confirmPayment = async (data, context) => {
    onlyFields(data, ['key', 'orderId', 'amount', 'method', 'reference', 'usedBeforeIsFine']);
    if (typeof data.key !== 'string' || !/^[A-Za-z0-9_-]{16,64}$/.test(data.key)) refuse('Please reload the page and try again.');
    if (!Object.hasOwn(METHODS, String(data.method))) refuse('Please choose how the money arrived.');
    if (!Number.isInteger(data.amount) || data.amount < 1) refuse('Please enter the amount in whole rupees.');
    if (data.reference !== undefined && typeof data.reference !== 'string') refuse('Please enter the transaction ID.');
    // The same ID typed with spaces, dashes or small letters is still the same ID
    const reference = (data.reference || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (data.method !== 'cash' && (reference.length < 4 || reference.length > 60)) refuse('Please enter the transaction ID from your bank or wallet account.');
    const orderRef = orderOf(data.orderId);
    const paymentRef = orderRef.collection('payments').doc(data.key);
    const usedRef = reference ? db.collection('paymentReferences').doc(await fingerprint(reference)) : null;

    return db.runTransaction(async (tx) => {
      const person = await readTeam(tx, context);
      const [order, saved, used] = [(await tx.get(orderRef)).data(), await tx.get(paymentRef), usedRef && (await tx.get(usedRef)).data()];
      if (!order) refuse('This order no longer exists.', 'not-found');
      if (saved.exists) return { advancePaid: order.advancePaid }; // a double-click or a retry
      if (['cancelled', 'rejected'].includes(order.status)) refuse('This order is cancelled. Money cannot be added to it.', 'failed-precondition');
      const paid = toNumber(order.advancePaid);
      const left = Math.round(toNumber(order.totalAmount)) - paid;
      if (data.amount > left) refuse(`Only PKR ${Math.max(0, left).toLocaleString('en-US')} of this order is open.`, 'failed-precondition');
      if (used && data.usedBeforeIsFine !== true) {
        refuse(`This transaction ID was already used for order ${used.orderNumber}. It may be an old screenshot.`, 'failed-precondition', { reason: 'used-before', orderNumber: used.orderNumber });
      }
      const stamp = FieldValue.serverTimestamp();
      const line = { amount: data.amount, method: data.method, reference };
      tx.create(paymentRef, { ...line, ...(used ? { alsoUsedFor: used.orderNumber } : {}), by: person.uid, byName: person.name, at: stamp });
      if (usedRef && !used) tx.create(usedRef, { orderId: orderRef.id, orderNumber: order.orderNumber || orderRef.id.slice(0, 8).toUpperCase(), at: stamp });
      tx.update(orderRef, { advancePaid: paid + data.amount, updatedAt: stamp });
      writeHistory(tx, orderRef, person, `paid_${data.key}`, { action: 'payment', ...line, ...(used ? { alsoUsedFor: used.orderNumber } : {}) });
      return { advancePaid: paid + data.amount };
    });
  };

  // A typing mistake. The line stays and is only marked, so that nothing can disappear quietly.
  const cancelPayment = async (data, context) => {
    onlyFields(data, ['orderId', 'paymentId']);
    if (typeof data.paymentId !== 'string' || !/^[A-Za-z0-9_-]{16,64}$/.test(data.paymentId)) refuse('Please choose a payment.');
    const orderRef = orderOf(data.orderId);
    const paymentRef = orderRef.collection('payments').doc(data.paymentId);
    return db.runTransaction(async (tx) => {
      const person = await readTeam(tx, context);
      if (person.role !== 'owner') refuse('Only the owner can remove a payment.', 'permission-denied');
      const [order, payment] = [(await tx.get(orderRef)).data(), (await tx.get(paymentRef)).data()];
      if (!order || !payment) refuse('This payment no longer exists.', 'not-found');
      if (payment.removedBy) return { advancePaid: order.advancePaid };
      // The ID may be used again when this was its first use
      const usedRef = payment.reference && !payment.alsoUsedFor ? db.collection('paymentReferences').doc(await fingerprint(payment.reference)) : null;
      const advancePaid = Math.max(0, toNumber(order.advancePaid) - payment.amount);
      const stamp = FieldValue.serverTimestamp();
      tx.update(paymentRef, { removedBy: person.uid, removedByName: person.name, removedAt: stamp });
      tx.update(orderRef, { advancePaid, updatedAt: stamp });
      if (usedRef) tx.delete(usedRef);
      writeHistory(tx, orderRef, person, `removed_${data.paymentId}`, { action: 'payment_removed', amount: payment.amount, method: payment.method, reference: payment.reference });
      return { advancePaid };
    });
  };

  return { cancelPayment, confirmPayment };
};

module.exports = { createPaymentApi, METHODS };
