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
const enter = (email, account, extra) => {
  state().currentUser = { uid: account.uid, email, loginAt: now(), emailVerified: account.emailVerified ?? true, ...extra };
  emit();
  return { user: state().currentUser };
};
export const signInWithEmailAndPassword = async (_auth, email, password) => {
  const account = state().accounts.get(email);
  if (!account || account.password !== password) throw new FirebaseError('auth/invalid-credential');
  if (account.secondStep) throw Object.assign(new FirebaseError('auth/multi-factor-auth-required'), { email });
  return enter(email, account);
};

// Two-step login. The right code is always 123456
export const CODE = '123456';
const checkCode = (code) => { if (code !== CODE) throw new FirebaseError('auth/invalid-verification-code'); };
export const TotpMultiFactorGenerator = {
  FACTOR_ID: 'totp',
  generateSecret: async () => ({ secretKey: 'JBSWY3DPEHPK3PXP', generateQrCodeUrl: (email, name) => `otpauth://totp/${encodeURIComponent(name)}:${encodeURIComponent(email)}?secret=JBSWY3DPEHPK3PXP` }),
  assertionForEnrollment: (_secret, code) => ({ code }),
  assertionForSignIn: (_uid, code) => ({ code }),
};
const accountOf = (user) => [...state().accounts.values()].find(({ uid }) => uid === user.uid);
export const multiFactor = (user) => ({
  enrolledFactors: accountOf(user)?.secondStep ? [{ uid: 'factor', factorId: 'totp' }] : [],
  getSession: async () => ({}),
  enroll: async ({ code }) => { checkCode(code); accountOf(user).secondStep = true; },
});
export const getMultiFactorResolver = (_auth, { email }) => ({
  hints: [{ uid: 'factor', factorId: 'totp' }],
  resolveSignIn: async ({ code }) => { checkCode(code); return enter(email, state().accounts.get(email), { secondFactor: 'totp' }); },
});
export const getIdTokenResult = async (user) => ({ claims: { firebase: user.secondFactor ? { sign_in_second_factor: user.secondFactor } : {} } });
export const sendEmailVerification = async (user) => { state().calls.push({ op: 'sendEmailVerification', path: user.email }); };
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
