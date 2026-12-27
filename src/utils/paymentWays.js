// How money can arrive. Keep in step with METHODS in functions/payments.js
export const PAYMENT_WAYS = [['bank', 'Bank transfer'], ['raast', 'Raast'], ['jazzcash', 'JazzCash'], ['easypaisa', 'Easypaisa'], ['cash', 'Cash']];
export const paymentWay = (method) => PAYMENT_WAYS.find(([key]) => key === method)?.[1] || 'Payment';
