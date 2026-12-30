import { httpsCallable } from 'firebase/functions';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, functions } from '../firebase/config';

// Only the server saves money (functions/payments.js): it checks the role, the amount and
// whether the transaction ID was used before.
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
export const refundPayment = (refund) => ask('refundPayment', refund);
export const cancelPayment = (orderId, paymentId) => ask('cancelPayment', { orderId, paymentId });

// "The customer says it is sent." It counts as paid only after confirmPayment.
export const markDepositReported = (order, person) =>
  updateDoc(doc(db, 'orders', order.id), { depositReportedAt: serverTimestamp(), depositReportedBy: person.uid });

export const markPhoneChecked = (order, person) =>
  updateDoc(doc(db, 'orders', order.id), { phoneCheckedAt: serverTimestamp(), phoneCheckedBy: person.uid });
