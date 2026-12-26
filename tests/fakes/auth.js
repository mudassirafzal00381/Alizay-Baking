import { state, FirebaseError, newId } from './store.js';

const auth = { get currentUser() { return state().currentUser; } };
const emit = () => { for (const l of [...state().authListeners]) l(state().currentUser); };

const now = () => Math.floor(Date.now() / 1000);

export const getAuth = () => auth;
export const initializeAuth = () => auth;
export const getReactNativePersistence = () => ({});
export const onAuthStateChanged = (_auth, callback) => {
  let active = true;
  const listener = (u) => active && callback(u);
  state().authListeners.add(listener);
  queueMicrotask(() => listener(state().currentUser));
  return () => { active = false; state().authListeners.delete(listener); };
};
export const signInWithEmailAndPassword = async (_auth, email, password) => {
  const account = state().accounts.get(email);
  if (!account || account.password !== password) throw new FirebaseError('auth/invalid-credential');
  state().currentUser = { uid: account.uid, email, loginAt: now() };
  emit();
  return { user: state().currentUser };
};
export const createUserWithEmailAndPassword = async (_auth, email, password) => {
  if (state().accounts.has(email)) throw new FirebaseError('auth/email-already-in-use');
  const uid = newId();
  state().accounts.set(email, { uid, password, email });
  state().currentUser = { uid, email, loginAt: now() };
  emit();
  return { user: state().currentUser };
};
export const signOut = async () => { state().currentUser = null; emit(); };
export const sendPasswordResetEmail = async () => {};
export const connectAuthEmulator = () => {};
export const reload = async (user) => { if (![...state().accounts.values()].some(({ uid }) => uid === user.uid)) throw new FirebaseError('auth/user-token-expired'); };
export const EmailAuthProvider = { credential: (email, password) => ({ email, password }) };
export const reauthenticateWithCredential = async (user, { email, password }) => {
  const account = state().accounts.get(email);
  if (!account || account.password !== password || account.uid !== user.uid) throw new FirebaseError('auth/invalid-credential');
  state().currentUser.loginAt = now();
};
