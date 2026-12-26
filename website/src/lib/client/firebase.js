'use client';
// Firebase is large, so it is only downloaded on the pages that need it: checkout,
// tracking, account and custom cakes. The menu works without it.
import { chooseProject, FUNCTIONS_REGION, PORTS } from '../../../../customer-app/src/firebase/environments.js';

const database = process.env.SHOP_DATABASE;
const local = database === 'local';
const once = (work) => { let result; return () => { result ||= work().catch((error) => { result = undefined; throw error; }); return result; }; };

const getFirebaseApp = once(async () => {
  const { initializeApp } = await import('firebase/app');
  // The website has its own app ID: with App Check it proves that an order is from the website
  const app = initializeApp({ ...chooseProject(database), ...(process.env.WEBSITE_APP_ID ? { appId: process.env.WEBSITE_APP_ID } : {}) });
  if (local || process.env.APP_CHECK_KEY) {
    const { CustomProvider, initializeAppCheck, ReCaptchaEnterpriseProvider } = await import('firebase/app-check');
    const part = (value) => btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
    initializeAppCheck(app, {
      isTokenAutoRefreshEnabled: true,
      // The emulator does not check the signature; the real server does
      provider: local
        ? new CustomProvider({ getToken: async () => ({ token: `${part({ alg: 'none', typ: 'JWT' })}.${part({ sub: process.env.WEBSITE_APP_ID, exp: 4102444800 })}.x`, expireTimeMillis: Date.now() + 3600000 }) })
        : new ReCaptchaEnterpriseProvider(process.env.APP_CHECK_KEY),
    });
  }
  return app;
});

export const getAuthTools = once(async () => {
  const [app, sdk] = await Promise.all([getFirebaseApp(), import('firebase/auth')]);
  const auth = sdk.initializeAuth(app, { persistence: [sdk.indexedDBLocalPersistence, sdk.browserLocalPersistence, sdk.inMemoryPersistence] });
  auth.languageCode = 'en';
  if (local) {
    sdk.connectAuthEmulator(auth, `http://${window.location.hostname}:${PORTS.auth}`, { disableWarnings: true });
    auth.settings.appVerificationDisabledForTesting = true; // no reCAPTCHA for the emulator's own codes
  }
  return { ...sdk, auth };
});

export const getDataTools = once(async () => {
  const [app, sdk] = await Promise.all([getFirebaseApp(), import('firebase/firestore')]);
  await getAuthTools(); // otherwise the first question is asked without the login
  const db = sdk.initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
  if (local) sdk.connectFirestoreEmulator(db, window.location.hostname, PORTS.firestore);
  return { ...sdk, db };
});

const getServer = once(async () => {
  const [app, sdk] = await Promise.all([getFirebaseApp(), import('firebase/functions'), getAuthTools()]);
  const functions = sdk.getFunctions(app, FUNCTIONS_REGION);
  if (local) sdk.connectFunctionsEmulator(functions, window.location.hostname, PORTS.functions);
  return (name, data) => sdk.httpsCallable(functions, name, { timeout: 60000 })(data);
});
export const callServer = async (name, data) => (await getServer())(name, data);
