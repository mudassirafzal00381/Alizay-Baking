// src/firebase/config.js
import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBvYSQlx1v0gv58WenX44sLskITr44CkqQ",
  authDomain: "alizay-baking.firebaseapp.com",
  projectId: "alizay-baking",
  storageBucket: "alizay-baking.firebasestorage.app",
  messagingSenderId: "248332314974",
  appId: "1:248332314974:web:54463403be70bca228c7cf",
  measurementId: "G-3EQHW15VNV"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Services
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;
