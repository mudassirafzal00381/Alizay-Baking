// Tells the bakery about crashes and errors (functions/problems.js). Only the kind of error,
// the place in the code, the phone system and the app version are sent: nothing about the customer.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase/config';
import { APP_VERSION } from './version';

const KEY = '@problems';
const AT_ONCE = 5;
const seen = new Set();

// "at renderItem (index.bundle:1:20)" and "renderItem@..." -> "renderItem"
const placesIn = (stack) => [...String(stack || '').matchAll(/(?:\bat |^)([A-Za-z_$][\w$.<>]*)(?: \(|@)/gm)].map((match) => match[1]).slice(0, 6);

const load = async () => {
  try {
    const list = JSON.parse(await AsyncStorage.getItem(KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

// Send what is waiting. Without internet it stays on the phone for the next start.
export const sendProblems = async () => {
  try {
    const waiting = await load();
    if (waiting.length === 0) return;
    await AsyncStorage.removeItem(KEY);
    const results = await Promise.allSettled(waiting.map((problem) => httpsCallable(functions, 'reportProblem')(problem)));
    const failed = waiting.filter((_, i) => results[i].status === 'rejected' && !String(results[i].reason?.code).includes('invalid-argument'));
    if (failed.length > 0) await AsyncStorage.setItem(KEY, JSON.stringify([...failed, ...(await load())].slice(0, AT_ONCE)));
  } catch {
    // a report about a problem must never become a problem itself
  }
};

export const keepProblem = async (error, { fatal = false, componentStack = '' } = {}) => {
  try {
    const message = String(error?.message || error || 'Unknown error').slice(0, 1000);
    if (seen.has(message) || seen.size >= AT_ONCE) return;
    seen.add(message);
    const problem = { message, place: [...placesIn(componentStack), ...placesIn(error?.stack)].slice(0, 6), platform: Platform.OS, version: APP_VERSION, fatal };
    await AsyncStorage.setItem(KEY, JSON.stringify([...(await load()), problem].slice(0, AT_ONCE)));
  } catch {
    // see above
  }
};

export const reportProblem = async (error, extra) => {
  if (__DEV__) return;
  await keepProblem(error, extra);
  await sendProblems();
};

// Errors outside of React. A fatal one closes the app, so it is saved first and sent at the next start.
export const watchForCrashes = () => {
  const system = globalThis.ErrorUtils;
  if (__DEV__ || !system?.setGlobalHandler) return;
  const before = system.getGlobalHandler?.();
  system.setGlobalHandler((error, fatal) => {
    const saved = keepProblem(error, { fatal });
    Promise.race([saved, new Promise((resolve) => setTimeout(resolve, 1000))]).then(() => before?.(error, fatal));
  });
  sendProblems();
};
