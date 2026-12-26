//connects the Alizay Baking app to Firebase 
// sets up Authentication, Firestore Database, and Storage.
// sets up login, database, and file storage
// keeps users logged in even after closing the app.

import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeAuth, getAuth, getReactNativePersistence } from 'firebase/auth';
import { initializeFirestore, getFirestore, setLogLevel } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Alizay Baking Firebase project keys
const firebaseConfig = {
  apiKey: "AIzaSyBvYSQlx1v0gv58WenX44sLskITr44CkqQ",
  authDomain: "alizay-baking.firebaseapp.com",
  projectId: "alizay-baking",
  storageBucket: "alizay-baking.firebasestorage.app",
  messagingSenderId: "248332314974",
  appId: "1:248332314974:web:54463403be70bca228c7cf",
  measurementId: "G-3EQHW15VNV"
};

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

// Silence extra Firestore logs
try {
  setLogLevel('silent');
} catch (e) { }

// Export Firebase services
export const auth = authInstance;
export const db = dbInstance;
export const storage = getStorage(app);

export default app;
