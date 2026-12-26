'use client';
// Orders and requests are made by the bakery's server (functions/orders.js)
import { fingerprint, newKey } from '../../../../customer-app/src/utils/orderKey.js';
import { readCampaign } from '../../components/Campaign';
import { callServer } from './firebase';
import { readStored, writeStored } from './store';

// The server has read it and said no; its message is written for the customer
const REFUSALS = ['invalid-argument', 'failed-precondition', 'permission-denied', 'unauthenticated', 'not-found', 'resource-exhausted'];
const refusal = (error) => (REFUSALS.includes(String(error?.code || '').replace('functions/', '')) ? Object.assign(new Error(error.message), { details: error.details }) : null);

// The same order keeps the same key until the server has answered, so that a double click,
// bad internet or a closed page never orders twice.
export const submitOnce = async (name, uid, payload) => {
  const place = `alizay_pending_${name}_${uid}`;
  const print = fingerprint(payload);
  const saved = readStored(place, null);
  const key = saved?.print === print ? saved.key : newKey();
  writeStored(place, { print, key });
  const campaign = readCampaign();
  try {
    const { data } = await callServer(name, { ...payload, key, client: { platform: 'website', ...(campaign ? { campaign } : {}) } });
    writeStored(place, undefined);
    return data;
  } catch (error) {
    if (refusal(error)) throw refusal(error);
    console.warn(`${name} failed:`, error?.message);
    throw new Error('No answer from the bakery. Please check your internet and try again. The same order is never saved twice.');
  }
};

// For questions that may be asked twice without harm
export const askServer = async (name, payload) => {
  try {
    return (await callServer(name, payload)).data;
  } catch (error) {
    if (refusal(error)) throw refusal(error);
    console.warn(`${name} failed:`, error?.message);
    throw new Error('No answer from the bakery. Please check your internet and try again.');
  }
};
export const trackOrder = (orderNumber, phone) => askServer('trackOrder', { orderNumber, phone });
