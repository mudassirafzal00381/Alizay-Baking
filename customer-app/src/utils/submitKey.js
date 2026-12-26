// A key that belongs to one order or request. The server makes one order per key, so a
// double tap, bad internet or a restart of the app in the middle never orders twice.
// The key stays the same until the server has answered, or the customer changes something.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { fingerprint, newKey } from './orderKey';

const storageKey = (name, uid) => `@pending_${name}:${uid || 'guest'}`;

export const getSubmitKey = async (name, uid, payload) => {
  const print = fingerprint(payload);
  try {
    const saved = JSON.parse(await AsyncStorage.getItem(storageKey(name, uid)));
    if (saved?.print === print && saved.key) return saved.key;
  } catch {
    // nothing useful saved: make a new key
  }
  const key = newKey();
  await AsyncStorage.setItem(storageKey(name, uid), JSON.stringify({ print, key }))
    .catch(error => console.warn('Could not remember the order key:', error?.message));
  return key;
};

// After an answer from the server the next order needs a new key, also when it is identical
export const forgetSubmitKey = (name, uid) =>
  AsyncStorage.removeItem(storageKey(name, uid)).catch(() => { });
