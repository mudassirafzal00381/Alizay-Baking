// A key that belongs to one order or request. The server makes one order per key, so a
// double tap, bad internet or a restart of the app in the middle never orders twice.
// The key stays the same until the server has answered, or the customer changes something.

import AsyncStorage from '@react-native-async-storage/async-storage';

const storageKey = (name, uid) => `@pending_${name}:${uid || 'guest'}`;

// Short fingerprint of what is being sent (it can contain photos, so the text itself is not stored)
const fingerprint = (value) => {
  const text = JSON.stringify(value);
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  return `${text.length}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
};

const randomPart = () => Math.random().toString(36).slice(2, 12).padEnd(10, '0');

export const getSubmitKey = async (name, uid, payload) => {
  const print = fingerprint(payload);
  try {
    const saved = JSON.parse(await AsyncStorage.getItem(storageKey(name, uid)));
    if (saved?.print === print && saved.key) return saved.key;
  } catch {
    // nothing useful saved: make a new key
  }
  const key = `${Date.now().toString(36)}-${randomPart()}-${randomPart()}`;
  await AsyncStorage.setItem(storageKey(name, uid), JSON.stringify({ print, key }))
    .catch(error => console.warn('Could not remember the order key:', error?.message));
  return key;
};

// After an answer from the server the next order needs a new key, also when it is identical
export const forgetSubmitKey = (name, uid) =>
  AsyncStorage.removeItem(storageKey(name, uid)).catch(() => { });
