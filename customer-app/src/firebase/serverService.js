// Calls the bakery's server functions (functions/), which make orders and requests.

import { Platform } from 'react-native';
import { httpsCallable } from 'firebase/functions';
import { functions } from './config';
import { getSubmitKey, forgetSubmitKey } from '../utils/submitKey';
import { APP_VERSION } from '../utils/version';

// Only information for the bakery; the server finds out the real source by itself
const client = {
  ...(Platform.OS === 'web' ? {} : { platform: Platform.OS }),
  version: APP_VERSION,
};

// The server has read the order and said no; its message is written for the customer
const REFUSALS = ['invalid-argument', 'failed-precondition', 'permission-denied', 'unauthenticated'];
const refusal = (error) => (REFUSALS.includes(String(error?.code || '').replace('functions/', ''))
  ? Object.assign(new Error(error.message), { details: error.details })
  : null);

// For questions that may be asked twice without harm
export const askServer = async (functionName, payload) => {
  try {
    return (await httpsCallable(functions, functionName)(payload)).data;
  } catch (error) {
    if (refusal(error)) throw refusal(error);
    console.error(`${functionName} failed:`, error);
    throw new Error('No answer from the bakery. Please check your internet and try again.');
  }
};

export const submitOnce = async (functionName, uid, payload) => {
  const key = await getSubmitKey(functionName, uid, payload);
  try {
    const { data } = await httpsCallable(functions, functionName)({ ...payload, key, client });
    await forgetSubmitKey(functionName, uid);
    return data;
  } catch (error) {
    if (refusal(error)) throw refusal(error);
    console.error(`${functionName} failed:`, error);
    // It may have arrived. The key is kept, so trying again cannot order twice.
    throw new Error('No answer from the bakery. Please check your internet and try again. The same order is never saved twice.');
  }
};
