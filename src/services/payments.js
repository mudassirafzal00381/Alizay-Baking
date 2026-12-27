import { httpsCallable } from 'firebase/functions';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, functions } from '../firebase/config';

// Only the server saves money (functions/payments.js): it checks the role, the amount and
// whether the transaction ID was used before.
export const PAYMENT_WAYS = [['bank', 'Bank transfer'], ['raast', 'Raast'], ['jazzcash', 'JazzCash'], ['easypaisa', 'Easypaisa'], ['cash', 'Cash']];
export const paymentWay = (method) => PAYMENT_WAYS.find(([key]) => key === method)?.[1] || 'Payment';

const ask = async (name, data) => {
  try {
    return (await httpsCallable(functions, name)(data)).data;
  } catch (error) {
    const problem = new Error(['functions/internal', 'functions/unavailable', 'functions/not-found'].includes(error.code) && !/order|payment/i.test(error.message)
      ? 'The server could not be reached. Please check your internet and try again.' : error.message);
    problem.reason = error.details?.reason;
    throw problem;
  }
};
export const confirmPayment = (payment) => ask('confirmPayment', payment);
export const cancelPayment = (orderId, paymentId) => ask('cancelPayment', { orderId, paymentId });

export const markPhoneChecked = (order, person) =>
  updateDoc(doc(db, 'orders', order.id), { phoneCheckedAt: serverTimestamp(), phoneCheckedBy: person.uid });
