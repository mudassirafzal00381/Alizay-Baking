'use client';
// The same accounts as in the app (customer-app/src/firebase/authService.js)
import { CANCELLABLE_STATUSES } from '../../../../customer-app/src/constants/orderConstants.js';
import { getAuthTools, getDataTools } from './firebase';
import { lastOrder } from './lastOrder';
import { askServer } from './server';

export const normalizeEmail = (email) => String(email || '').replace(/[\s\u200B-\u200D\uFEFF]+/g, '').toLowerCase();
export const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));

const MESSAGES = {
  'auth/invalid-credential': 'Email or password does not match your registered account.',
  'auth/wrong-password': 'Email or password does not match your registered account.',
  'auth/user-not-found': 'Email or password does not match your registered account.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/email-already-in-use': 'This email is already registered. Please log in instead.',
  'auth/weak-password': 'Password must be at least 6 characters.',
  'auth/too-many-requests': 'Too many attempts. Please wait a while and try again.',
  'auth/network-request-failed': 'Network error. Please check your internet connection.',
  'auth/invalid-phone-number': 'Enter a valid mobile number, e.g. 0300-1234567',
  'auth/invalid-verification-code': 'This code is not right. Please check the SMS.',
  'auth/code-expired': 'This code is too old. Please ask for a new one.',
};
const friendly = (error, other) => {
  if (!error?.code) return error;
  console.warn('Login:', error.code);
  return new Error(MESSAGES[error.code] || other);
};

export const logIn = async (email, password) => {
  const { auth, signInWithEmailAndPassword, signOut } = await getAuthTools();
  try {
    const { user } = await signInWithEmailAndPassword(auth, normalizeEmail(email), password);
    const { db, doc, getDoc } = await getDataTools();
    const profile = (await getDoc(doc(db, 'users', user.uid))).data();
    if (profile?.isBlocked) {
      await signOut(auth);
      throw new Error('Your account has been blocked. Please contact the bakery.');
    }
  } catch (error) { throw friendly(error, 'Login failed. Please try again.'); }
};

export const signUp = async ({ name, email, phone, password }) => {
  const { auth, createUserWithEmailAndPassword } = await getAuthTools();
  try {
    const { user } = await createUserWithEmailAndPassword(auth, normalizeEmail(email), password);
    const { db, doc, serverTimestamp, setDoc } = await getDataTools();
    await setDoc(doc(db, 'users', user.uid), { uid: user.uid, name: name.trim(), email: normalizeEmail(email), phone, address: '', isBlocked: false, createdAt: serverTimestamp() });
  } catch (error) { throw friendly(error, 'Registration failed. Please try again.'); }
};

export const resetPassword = async (email) => {
  const { auth, sendPasswordResetEmail } = await getAuthTools();
  try { await sendPasswordResetEmail(auth, normalizeEmail(email)); } catch (error) {
    if (error.code === 'auth/user-not-found') return; // do not tell strangers who has an account
    throw friendly(error, 'Could not send the reset email. Please try again.');
  }
};
export const logOut = async () => { const { auth, signOut } = await getAuthTools(); await signOut(auth); };

// A guest proves the mobile number with a code by SMS. Returns the function that checks it.
let robotCheck;
export const sendCode = async (phone, place) => {
  const { auth, RecaptchaVerifier, signInWithPhoneNumber } = await getAuthTools();
  try {
    robotCheck?.clear();
    robotCheck = new RecaptchaVerifier(auth, place, { size: 'invisible' });
    const sent = await signInWithPhoneNumber(auth, `+92${phone.slice(1)}`, robotCheck);
    return async (code) => {
      try { return (await sent.confirm(code)).user; } catch (error) { throw friendly(error, 'The code could not be checked. Please try again.'); }
    };
  } catch (error) { throw friendly(error, 'We could not send a code to this number. Please log in, or order on WhatsApp.'); }
};

// The server deletes everything (functions/account.js). It wants a login from the last minutes:
// the password here, or a new code by SMS from a guest.
export const deleteAccount = async (password) => {
  const { auth, EmailAuthProvider, reauthenticateWithCredential, reload, signOut } = await getAuthTools();
  const user = auth.currentUser;
  if (!user) throw new Error('Please log in first.');
  if (password !== null) {
    try { await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password)); } catch (error) {
      throw ['auth/invalid-credential', 'auth/wrong-password'].includes(error.code) ? new Error('This password is not right.') : friendly(error, 'The password could not be checked. Please try again.');
    }
  }
  let result = { openOrders: 0 };
  try { result = await askServer('deleteAccount', { confirm: 'delete' }); } catch (error) {
    // When only the answer got lost, the account is gone
    const gone = await reload(user).then(() => false, (problem) => ['auth/user-not-found', 'auth/user-token-expired'].includes(problem?.code));
    if (!gone) throw error;
  }
  lastOrder.write(undefined);
  await signOut(auth);
  return result;
};

export const saveProfile = async (uid, { name, phone }) => {
  const { db, doc, updateDoc } = await getDataTools();
  await updateDoc(doc(db, 'users', uid), { name: name.trim(), phone });
};

// Offers are only sent to customers who switched them on, and can be switched off again
export const saveOffers = async (uid, whatsappOffers) => {
  const { db, doc, updateDoc } = await getDataTools();
  await updateDoc(doc(db, 'users', uid), { whatsappOffers });
};

const created = (item) => item.createdAt?.toMillis?.() ?? Date.now(); // empty while it is being saved
// Listens until the returned function is called, also when that happens before it started
const listen = (work) => {
  let stop = () => {};
  let ended = false;
  getDataTools().then((tools) => { if (!ended) stop = work(tools); }).catch(() => {});
  return () => { ended = true; stop(); };
};
const newest = (list) => list.docs.map((item) => ({ id: item.id, ...item.data() })).sort((a, b) => created(b) - created(a));

export const watchAddresses = (uid, onChange, onProblem = () => {}) => listen(({ db, collection, onSnapshot }) => onSnapshot(collection(db, 'users', uid, 'addresses'), (list) => onChange(newest(list)), onProblem));
export const addAddress = async (uid, address) => {
  const { db, addDoc, collection, serverTimestamp } = await getDataTools();
  await addDoc(collection(db, 'users', uid, 'addresses'), { ...address, createdAt: serverTimestamp() });
};
export const updateAddress = async (uid, id, changes) => { const { db, doc, updateDoc } = await getDataTools(); await updateDoc(doc(db, 'users', uid, 'addresses', id), changes); };
export const removeAddress = async (uid, id) => { const { db, deleteDoc, doc } = await getDataTools(); await deleteDoc(doc(db, 'users', uid, 'addresses', id)); };

export const watchOrders = (uid, onChange, onProblem) => listen(({ db, collection, onSnapshot, query, where }) => {
  const found = {};
  const stops = ['orders', 'customOrders'].map((name) => onSnapshot(query(collection(db, name), where('userId', '==', uid)), (list) => {
    found[name] = newest(list).map((item) => ({ ...item, isCustomRequest: name === 'customOrders' }));
    if (!found.orders || !found.customOrders) return;
    // a request that became an order is shown once, as the order
    const made = new Set(found.orders.map((order) => order.customOrderId).filter(Boolean));
    onChange([...found.orders, ...found.customOrders.filter((item) => !made.has(item.id))].sort((a, b) => created(b) - created(a)));
  }, onProblem));
  return () => stops.forEach((stop) => stop());
});
export const watchOrder = (kind, id, onChange, onProblem) => listen(({ db, doc, onSnapshot }) => onSnapshot(doc(db, kind, id), (saved) => (
  onChange(saved.exists() ? { id, ...saved.data(), isCustomRequest: kind === 'customOrders' } : null)
), onProblem));

export const canCancel = (order) => !order.isCustomRequest && CANCELLABLE_STATUSES.includes(order.status || 'placed');
// The change and its line in the order's history are saved together (firestore.rules)
export const cancelOrder = async (order, user, name) => {
  const { db, collection, doc, serverTimestamp, writeBatch } = await getDataTools();
  const place = doc(db, 'orders', order.id);
  const change = doc(collection(place, 'history'));
  const batch = writeBatch(db);
  batch.update(place, { status: 'cancelled', updatedAt: serverTimestamp(), lastChange: change.id });
  batch.set(change, { action: 'status', from: order.status || 'placed', to: 'cancelled', by: user.uid, byName: name ?? 'No name', at: serverTimestamp() });
  try { await batch.commit(); } catch { throw new Error('This order can no longer be cancelled here. Please ask us on WhatsApp.'); }
};
