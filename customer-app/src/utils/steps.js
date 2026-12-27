// Tells the bakery that somebody opened the app, looked at a product, the cart or the checkout.
// Only the kind of step and the phone system are sent, once per start of the app: nothing about
// the customer (functions/visits.js).
import { Platform } from 'react-native';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase/config';

const counted = new Set();

export const countStep = (step) => {
  if (!['android', 'ios'].includes(Platform.OS) || counted.has(step)) return;
  counted.add(step);
  httpsCallable(functions, 'countStep')({ step, platform: Platform.OS }).catch(() => {});
};
