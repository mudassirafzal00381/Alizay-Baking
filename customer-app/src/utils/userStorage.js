// Phone storage kept separately for each account, so that a second person
// signing in on the same phone does not see the first person's cart or addresses.

import AsyncStorage from '@react-native-async-storage/async-storage';

export const STORAGE_KEYS = {
  cart: '@bakery_cart',
  addresses: '@saved_addresses',
  recentlyViewed: '@recently_viewed',
};

const userKey = (key, uid) => `${key}:${uid || 'guest'}`;

const parseList = (text) => {
  try {
    const value = JSON.parse(text);
    return Array.isArray(value) ? value : [];
  } catch {
    return []; // damaged data must not stop the app from opening
  }
};

export const loadUserList = async (key, uid) => {
  const stored = await AsyncStorage.getItem(userKey(key, uid));
  if (stored !== null) return parseList(stored);
  if (!uid) return [];

  // Data saved by older app versions had no owner: hand it to the first account that signs in
  const legacy = await AsyncStorage.getItem(key);
  if (legacy === null) return [];
  const list = parseList(legacy);
  await AsyncStorage.setItem(userKey(key, uid), JSON.stringify(list));
  await AsyncStorage.removeItem(key);
  return list;
};

export const saveUserList = (key, uid, list) =>
  AsyncStorage.setItem(userKey(key, uid), JSON.stringify(list));
