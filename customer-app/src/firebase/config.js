//connects the Alizay Baking app to Firebase 
// sets up Authentication, Firestore Database, and Storage.
// sets up login, database, and file storage
// keeps users logged in even after closing the app.

import { initializeApp, getApps, getApp } from 'firebase/app';
import { connectAuthEmulator, initializeAuth, getAuth, getReactNativePersistence } from 'firebase/auth';
import { connectFirestoreEmulator, initializeFirestore, getFirestore, setLogLevel } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';
import { getStorage } from 'firebase/storage';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { chooseProject, FUNCTIONS_REGION, PORTS } from './environments';

// "production", "staging" or "local". The start scripts and eas.json set EXPO_PUBLIC_DATABASE;
// without it a finished app uses the real bakery and development uses the test database.
export const database = process.env.EXPO_PUBLIC_DATABASE || (__DEV__ ? 'local' : 'production');
const firebaseConfig = chooseProject(database);

// Start Firebase app once (safe on reload)
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Setup Auth with phone storage so user stays logged in
let authInstance;
try {
  authInstance = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage)
  });
} catch (e) {
  authInstance = getAuth(app);
}

// Setup Firestore with long-polling for Expo Go
let dbInstance;
try {
  dbInstance = initializeFirestore(app, {
    experimentalForceLongPolling: true,
  });
} catch (e) {
  dbInstance = getFirestore(app);
}

// Orders are made on the server
const functionsInstance = getFunctions(app, FUNCTIONS_REGION);

// Local test database: runs on the computer that also serves the app to the phone
if (database === 'local') {
  const host = Constants.expoConfig?.hostUri?.split(':')[0] || '127.0.0.1';
  try {
    connectAuthEmulator(authInstance, `http://${host}:${PORTS.auth}`, { disableWarnings: true });
    connectFirestoreEmulator(dbInstance, host, PORTS.firestore);
    connectFunctionsEmulator(functionsInstance, host, PORTS.functions);
  } catch (e) {
    // already connected after a reload
  }
}

// Silence extra Firestore logs
try {
  setLogLevel('silent');
} catch (e) { }

// Export Firebase services
export const auth = authInstance;
export const db = dbInstance;
export const functions = functionsInstance;
export const storage = getStorage(app);

export default app;
