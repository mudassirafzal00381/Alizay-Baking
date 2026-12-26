'use client';
// Who is using the website: nobody, a guest with a checked mobile number, or a customer
// with the same account as in the app.
import { useSyncExternalStore } from 'react';
import { normalizePhone } from '../../../../customer-app/src/utils/validation.js';
import { getAuthTools, getDataTools } from './firebase';

const LOADING = { status: 'loading' };
let session = LOADING;
let started = false;
const listeners = new Set();
const set = (next) => { session = next; listeners.forEach((listen) => listen()); };

const start = async () => {
  started = true;
  let stopProfile = () => {};
  try {
    const { auth, onAuthStateChanged, signOut } = await getAuthTools();
    onAuthStateChanged(auth, async (user) => {
      stopProfile();
      stopProfile = () => {};
      if (!user) { set({ status: 'out' }); return; }
      if (session.user?.uid !== user.uid) set(LOADING);
      const { db, doc, onSnapshot } = await getDataTools();
      if (auth.currentUser?.uid !== user.uid) return;
      stopProfile = onSnapshot(doc(db, 'users', user.uid), (saved) => {
        const profile = saved.data() || null;
        if (profile?.isBlocked) { signOut(auth); return; }
        set({ status: 'in', user, profile, guestPhone: profile ? null : normalizePhone(user.phoneNumber) });
      }, (error) => {
        console.warn('The profile could not be loaded:', error.message);
        if (auth.currentUser) set({ status: 'in', user, profile: null, guestPhone: normalizePhone(user.phoneNumber) });
      });
    });
  } catch (error) {
    started = false;
    console.warn('Login is not available:', error.message);
    set({ status: 'out', problem: 'Please check your internet and open this page again.' });
  }
};
const subscribe = (listen) => {
  listeners.add(listen);
  if (!started) start();
  return () => listeners.delete(listen);
};
export const useSession = () => useSyncExternalStore(subscribe, () => session, () => LOADING);
