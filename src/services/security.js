import { httpsCallable } from 'firebase/functions';
import {
  getIdTokenResult, getMultiFactorResolver, multiFactor, sendEmailVerification, signInWithEmailAndPassword, signOut, TotpMultiFactorGenerator,
} from 'firebase/auth';
import { auth, functions } from '../firebase/config';

// Two-step login with an app like Google Authenticator, automatic sign-out, and a message to
// the owners about a login on a new device. The rules and functions/team.js check it again.

export const DEFAULT_SIGN_OUT_AFTER = 720; // minutes without a click; the panel stays open for order alerts
const ACTIVE_KEY = 'admin-last-active';
const DEVICE_KEY = 'admin-device';

const storage = {
  read: (key) => { try { return localStorage.getItem(key); } catch { return null; } },
  write: (key, value) => { try { localStorage.setItem(key, value); } catch { /* private window */ } },
};

// Shared by all tabs, and still there when the computer was switched off in between
export const markActive = (now = Date.now()) => storage.write(ACTIVE_KEY, String(now));
export const isIdle = (minutes, now = Date.now()) => {
  const last = Number(storage.read(ACTIVE_KEY));
  return last > 0 && now - last > minutes * 60000;
};

const deviceId = () => {
  let id = storage.read(DEVICE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    storage.write(DEVICE_KEY, id);
  }
  return id;
};
const browserName = () => {
  const { userAgent } = navigator;
  const browser = [['Edg/', 'Edge'], ['Firefox/', 'Firefox'], ['Chrome/', 'Chrome'], ['Safari/', 'Safari']].find(([sign]) => userAgent.includes(sign))?.[1] || 'Browser';
  const system = [['Android', 'Android'], ['iPhone', 'iPhone'], ['Windows', 'Windows'], ['Mac', 'Mac'], ['Linux', 'Linux']].find(([sign]) => userAgent.includes(sign))?.[1];
  return system ? `${browser} on ${system}` : browser;
};
const afterLogin = () => {
  markActive();
  // Customers who try to log in here are refused by the server, which is fine
  httpsCallable(functions, 'reportLogin')({ device: deviceId(), browser: browserName() })
    .catch((error) => { if (error.code !== 'functions/permission-denied') console.warn('This login was not reported:', error.message); });
};

// Returns null when the login is complete, or a function that wants the 6 digits
export const logIn = async (email, password) => {
  markActive(); // before the panel opens, or an old mark would sign out at once
  try {
    await signInWithEmailAndPassword(auth, email.trim(), password);
    afterLogin();
    return null;
  } catch (error) {
    if (error.code !== 'auth/multi-factor-auth-required') throw error;
    const resolver = getMultiFactorResolver(auth, error);
    const hint = resolver.hints.find(({ factorId }) => factorId === TotpMultiFactorGenerator.FACTOR_ID);
    if (!hint) throw error;
    return async (code) => {
      await resolver.resolveSignIn(TotpMultiFactorGenerator.assertionForSignIn(hint.uid, code));
      afterLogin();
    };
  }
};

export const usedSecondStep = async (user) => Boolean((await getIdTokenResult(user)).claims.firebase?.sign_in_second_factor);
export const secondStepOf = (user) => multiFactor(user).enrolledFactors.find(({ factorId }) => factorId === TotpMultiFactorGenerator.FACTOR_ID);
export const sendConfirmation = (user) => sendEmailVerification(user);

// The key for the authenticator app, and the function that finishes with the first code
export const startSecondStep = async (user) => {
  const secret = await TotpMultiFactorGenerator.generateSecret(await multiFactor(user).getSession());
  return {
    key: secret.secretKey,
    link: secret.generateQrCodeUrl(user.email, 'Alizay Baking Admin'),
    finish: async (code) => {
      await multiFactor(user).enroll(TotpMultiFactorGenerator.assertionForEnrollment(secret, code), 'Authenticator app');
      await signOut(auth); // the next login uses the code, which also proves that it works
    },
  };
};

export const securityProblem = (error) => ({
  'auth/invalid-verification-code': 'This code is not right. Please wait for the next one and try again.',
  'auth/totp-challenge-timeout': 'This took too long. Please sign in again.',
  'auth/requires-recent-login': 'Please sign out, sign in again and repeat this.',
  'auth/unverified-email': 'Please confirm your email address first.',
  'auth/operation-not-allowed': 'Two-step login is not switched on in Firebase yet. See docs/SECURITY.md.',
  'auth/network-request-failed': 'No connection. Please check your internet and try again.',
  'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
})[error?.code] || 'This did not work. Please try again.';

export const resetSecondStep = (uid) => httpsCallable(functions, 'resetTwoStep')({ uid });
