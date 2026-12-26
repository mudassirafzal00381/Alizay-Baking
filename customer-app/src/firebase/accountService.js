// Deletes the account on the server (functions/account.js) and what this phone remembers of it

import AsyncStorage from '@react-native-async-storage/async-storage';
import { EmailAuthProvider, reauthenticateWithCredential, reload, signOut } from 'firebase/auth';
import { auth } from './config';
import { getFriendlyAuthError } from './authService';
import { askServer } from './serverService';

const forgetOnPhone = async (uid) => {
  const keys = await AsyncStorage.getAllKeys();
  await Promise.all(keys.filter((key) => key.endsWith(`:${uid}`)).map((key) => AsyncStorage.removeItem(key)));
};

// After a lost answer the account may be gone already
const isGone = async (user) => {
  try {
    await reload(user);
    return false;
  } catch (error) {
    return ['auth/user-not-found', 'auth/user-token-expired'].includes(error?.code);
  }
};

export const deleteMyAccount = async (password) => {
  const user = auth.currentUser;
  if (!user) throw new Error('Please log in first.');
  let result = { openOrders: 0 };
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password)).catch((error) => {
      throw new Error(['auth/invalid-credential', 'auth/wrong-password'].includes(error?.code) ? 'This password is not right.' : getFriendlyAuthError(error, 'login'));
    });
    result = await askServer('deleteAccount', { confirm: 'delete' });
  } catch (error) {
    if (!(await isGone(user))) throw error;
  }
  await forgetOnPhone(user.uid).catch((error) => console.warn('Phone storage:', error?.message));
  await signOut(auth);
  return result;
};
