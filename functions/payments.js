// The only place that can say "this money has arrived" or "this money was given back". A person of the bakery looks into the
// real bank or wallet account first; a screenshot of a customer proves nothing. Who confirmed it
// is saved, and a transaction ID that was used before is found.
const { fingerprint } = require('./limits');
const { roleOfLogin } = require('./team');
const { toNumber } = require('./orderTotals');

const METHODS = { cash: 'Cash', bank: 'Bank transfer', raast: 'Raast', jazzcash: 'JazzCash', easypaisa: 'Easypaisa' };
const KEY = /^[A-Za-z0-9_-]{16,64}$/;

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

  // Three amounts on every order:
  // advancePaid: money that counts for the bill. moneyHeld: money of this order that the bakery
  // has now. refunded: money that was given back.
  const heldOf = (order) => toNumber(order.moneyHeld ?? order.advancePaid);
  const numberOf = (order, ref) => order.orderNumber || ref.id.slice(0, 8).toUpperCase();
  const rupees = (amount) => `PKR ${amount.toLocaleString('en-US')}`;
  const isCancelled = (order) => ['cancelled', 'rejected'].includes(order.status);

  // `check` refuses, or answers how the amounts of the order change
  const saveLine = async (data, context, { type, fields, ownerOnly, check, message }) => {
    onlyFields(data, ['key', 'orderId', 'amount', 'method', 'reference', 'usedBeforeIsFine', ...fields]);
    if (typeof data.key !== 'string' || !KEY.test(data.key)) refuse('Please reload the page and try again.');
    if (!Object.hasOwn(METHODS, String(data.method))) refuse('Please choose how the money was paid.');
    if (!Number.isInteger(data.amount) || data.amount < 1) refuse('Please enter the amount in whole rupees.');
    if (data.reference !== undefined && typeof data.reference !== 'string') refuse('Please enter the transaction ID.');
    // The same ID typed with spaces, dashes or small letters is still the same ID
    const reference = (data.reference || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (data.method !== 'cash' && (reference.length < 4 || reference.length > 60)) refuse('Please enter the transaction ID from your bank or wallet account.');
    const orderRef = orderOf(data.orderId);
    const lineRef = orderRef.collection('payments').doc(data.key);
    const usedRef = reference ? db.collection('paymentReferences').doc(await fingerprint(reference)) : null;

    return db.runTransaction(async (tx) => {
      const person = await readTeam(tx, context);
      if (ownerOnly && person.role !== 'owner') refuse('Only the owner can give money back.', 'permission-denied');
      const [order, saved, used] = [(await tx.get(orderRef)).data(), await tx.get(lineRef), usedRef && (await tx.get(usedRef)).data()];
      if (!order) refuse('This order no longer exists.', 'not-found');
      if (saved.exists) return { advancePaid: order.advancePaid }; // a double-click or a retry
      const { amounts, more = {} } = check(order);
      if (used && data.usedBeforeIsFine !== true) {
        refuse(`This transaction ID was already used for order ${used.orderNumber}. It may be an old screenshot.`, 'failed-precondition', { reason: 'used-before', orderNumber: used.orderNumber });
      }
      const stamp = FieldValue.serverTimestamp();
      const orderNumber = numberOf(order, orderRef);
      const line = { amount: data.amount, method: data.method, reference, ...more, ...(used ? { alsoUsedFor: used.orderNumber } : {}) };
      // The daily totals read all lines together, so each one says to which order it belongs
      tx.create(lineRef, { ...line, type, orderId: orderRef.id, orderNumber, by: person.uid, byName: person.name, at: stamp });
      if (usedRef && !used) tx.create(usedRef, { orderId: orderRef.id, orderNumber, at: stamp });
      tx.update(orderRef, { ...amounts, updatedAt: stamp });
      writeHistory(tx, orderRef, person, `${type}_${data.key}`, { action: type, ...line });
      if (data.method !== 'cash' && order.userId && !['guest', 'deleted'].includes(order.userId)) {
        tx.create(db.collection('notifications').doc(), {
          userId: order.userId, ...message(rupees(data.amount), orderNumber), type: 'order', orderId: orderRef.id, isRead: false, createdAt: stamp,
        });
      }
      return { advancePaid: amounts.advancePaid ?? order.advancePaid };
    });
  };

  const confirmPayment = (data, context) => saveLine(data, context, {
    type: 'payment',
    fields: ['lateIsFine'],
    message: (amount, number) => ({ title: 'Payment received', body: `We have received ${amount} for your order #${number}. Thank you!` }),
    check: (order) => {
      // Money can arrive after the customer has cancelled. It must be written down to be given back.
      if (isCancelled(order) && data.lateIsFine !== true) {
        refuse('This order is cancelled. Save the money only if it has really arrived, and then give it back.', 'failed-precondition', { reason: 'cancelled' });
      }
      const paid = toNumber(order.advancePaid);
      const left = Math.round(toNumber(order.totalAmount)) - paid;
      if (data.amount > left) refuse(`Only ${rupees(Math.max(0, left))} of this order is open.`, 'failed-precondition');
      return { amounts: { advancePaid: paid + data.amount, moneyHeld: heldOf(order) + data.amount } };
    },
  });

  // The owner sends the money first, from the bank, wallet or till, and then writes it down here
  const refundPayment = (data, context) => saveLine(data, context, {
    type: 'refund',
    ownerOnly: true,
    fields: ['reason'],
    message: (amount, number) => ({ title: 'Money given back', body: `We have sent you ${amount} back for your order #${number}.` }),
    check: (order) => {
      const reason = typeof data.reason === 'string' ? data.reason.trim() : '';
      if (reason.length < 3 || reason.length > 200) refuse('Please write why you give the money back (3 to 200 letters).');
      // While the bakery still bakes it would be unclear what the customer has to pay at the door
      if (!isCancelled(order) && order.status !== 'delivered') refuse('Please cancel the order first, or give money back after the delivery.', 'failed-precondition');
      const held = heldOf(order);
      if (data.amount > held) refuse(`Only ${rupees(Math.max(0, held))} of this order can be given back.`, 'failed-precondition');
      // After a cancelled order nothing was bought. After a delivery the bill stays paid.
      const paid = toNumber(order.advancePaid);
      const offBill = isCancelled(order) ? Math.max(0, paid - (held - data.amount)) : 0;
      return {
        amounts: { advancePaid: paid - offBill, moneyHeld: held - data.amount, refunded: toNumber(order.refunded) + data.amount },
        more: { reason, offBill },
      };
    },
  });

  // A typing mistake. The line stays and is only marked, so that nothing can disappear quietly.
  const cancelPayment = async (data, context) => {
    onlyFields(data, ['orderId', 'paymentId']);
    if (typeof data.paymentId !== 'string' || !KEY.test(data.paymentId)) refuse('Please choose a payment.');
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
      const [paid, held, { amount }] = [toNumber(order.advancePaid), heldOf(order), payment];
      if (payment.type !== 'refund' && (held < amount || paid < amount)) refuse('A part of this money was already given back. Please remove that line first.', 'failed-precondition');
      const amounts = payment.type === 'refund'
        ? { advancePaid: paid + toNumber(payment.offBill), moneyHeld: held + amount, refunded: Math.max(0, toNumber(order.refunded) - amount) }
        : { advancePaid: paid - amount, moneyHeld: held - amount };
      const stamp = FieldValue.serverTimestamp();
      tx.update(paymentRef, { removedBy: person.uid, removedByName: person.name, removedAt: stamp });
      tx.update(orderRef, { ...amounts, updatedAt: stamp });
      if (usedRef) tx.delete(usedRef);
      writeHistory(tx, orderRef, person, `removed_${data.paymentId}`, {
        action: payment.type === 'refund' ? 'refund_removed' : 'payment_removed', amount, method: payment.method, reference: payment.reference,
      });
      return { advancePaid: amounts.advancePaid };
    });
  };

  return { cancelPayment, confirmPayment, refundPayment };
};

module.exports = { createPaymentApi, METHODS };
