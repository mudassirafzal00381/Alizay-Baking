// Calls the bakery's server functions (functions/orders.js), which make orders and requests.

import { Platform } from 'react-native';
import { httpsCallable } from 'firebase/functions';
import { functions } from './config';
import { getSubmitKey, forgetSubmitKey } from '../utils/submitKey';
import appConfig from '../../app.json';

// Only information for the bakery; the server finds out the real source by itself
const client = {
  ...(Platform.OS === 'web' ? {} : { platform: Platform.OS }),
  version: appConfig.expo.version,
};

// The server has read the order and said no; its message is written for the customer
const REFUSALS = ['invalid-argument', 'failed-precondition', 'permission-denied', 'unauthenticated'];

export const submitOnce = async (functionName, uid, payload) => {
  const key = await getSubmitKey(functionName, uid, payload);
  try {
    const { data } = await httpsCallable(functions, functionName)({ ...payload, key, client });
    await forgetSubmitKey(functionName, uid);
    return data;
  } catch (error) {
    const code = String(error?.code || '').replace('functions/', '');
    if (REFUSALS.includes(code)) throw Object.assign(new Error(error.message), { details: error.details });
    console.error(`${functionName} failed:`, error);
    // It may have arrived. The key is kept, so trying again cannot order twice.
    throw new Error('No answer from the bakery. Please check your internet and try again. The same order is never saved twice.');
  }
};
