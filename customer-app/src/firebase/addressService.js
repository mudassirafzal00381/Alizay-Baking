// Saved delivery addresses. They belong to the account, so the app and the website show the same ones.

import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { db } from './config';
import { STORAGE_KEYS, loadUserList, saveUserList } from '../utils/userStorage';

const addressesOf = (uid) => collection(db, 'users', uid, 'addresses');
const clean = ({ fullName, phone, address, city, area, landmark, mapLink }) => ({
  fullName: String(fullName || '').trim(),
  phone: String(phone || '').trim(),
  address: String(address || '').trim(),
  city: String(city || '').trim(),
  area: String(area || '').trim(),
  landmark: String(landmark || '').trim(),
  mapLink: String(mapLink || '').trim(),
});

// Older app versions kept the addresses only on the phone: move them to the account once
export const moveOldAddresses = async (uid) => {
  const old = (await loadUserList(STORAGE_KEYS.addresses, uid)).filter(item => item && item.address);
  if (old.length === 0) return;
  const batch = writeBatch(db);
  old.forEach((item, index) => {
    // the same ID every time, so that a second try does not add it twice
    batch.set(doc(addressesOf(uid), `phone_${String(item.id || index).replace(/\W/g, '')}`), { ...clean(item), createdAt: new Date(Date.now() - index) });
  });
  await batch.commit();
  await saveUserList(STORAGE_KEYS.addresses, uid, []);
};

// Listen live to the addresses, newest first
export const subscribeToAddresses = (uid, callback, onProblem = () => { }) => {
  moveOldAddresses(uid).catch(error => console.warn('Old addresses are still on the phone:', error?.message));
  return onSnapshot(addressesOf(uid), (snapshot) => {
    const time = (item) => item.createdAt?.toMillis?.() ?? Date.now(); // empty while it is being saved
    callback(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a, b) => time(b) - time(a)));
  }, onProblem);
};

export const addAddress = async (uid, address) => {
  const ref = doc(addressesOf(uid));
  await setDoc(ref, { ...clean(address), createdAt: serverTimestamp() });
  return ref.id;
};
export const updateAddress = (uid, address) => setDoc(doc(addressesOf(uid), address.id), clean(address), { merge: true });
export const deleteAddress = (uid, id) => deleteDoc(doc(addressesOf(uid), id));
