// src/firebase/config.js
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';
import { getStorage } from 'firebase/storage';
import { chooseProject, FUNCTIONS_REGION, PORTS } from './environments';

// Set by vite.config.js: "production", "staging" or "local"
export const database = import.meta.env.VITE_DATABASE;

// Initialize Firebase
const app = initializeApp(chooseProject(database));

// Initialize Services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app, FUNCTIONS_REGION);

if (database === 'local') {
  connectAuthEmulator(auth, `http://127.0.0.1:${PORTS.auth}`, { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', PORTS.firestore);
  connectFunctionsEmulator(functions, '127.0.0.1', PORTS.functions);
}

export default app;
