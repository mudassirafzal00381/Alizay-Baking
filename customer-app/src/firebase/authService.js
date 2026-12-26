// Firebase 
// manage login, sign up, logout, and password reset functions


import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './config';

// Clean email by removing any spaces/invisible characters and lowercasing
export const normalizeEmail = (email) =>
  String(email || '').replace(/[\s\u200B-\u200D\uFEFF]+/g, '').toLowerCase();

// Shared email format check used by Sign Up and Login
export const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));

// Track sign-up flow so AuthContext waits until sign-out finishes
let isRegistering = false;
export const isRegistrationInProgress = () => isRegistering;

// Map Firebase auth error codes to simple, clear messages
const AUTH_ERROR_MESSAGES = {
  'auth/invalid-credential': 'Email or password does not match your registered account.',
  'auth/wrong-password': 'Email or password does not match your registered account.',
  'auth/user-not-found': 'Email or password does not match your registered account.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/email-already-in-use': 'This email is already registered. Please login instead.',
  'auth/weak-password': 'Password must be at least 6 characters.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/network-request-failed': 'Network error. Please check your internet connection.',
};

export const getFriendlyAuthError = (error, action) => {
  if (error?.code && AUTH_ERROR_MESSAGES[error.code]) {
    return AUTH_ERROR_MESSAGES[error.code];
  }
  if (action === 'login') return 'Login failed. Please try again.';
  if (action === 'reset') return 'Could not send the reset email. Please try again.';
  return 'Registration failed. Please try again.';
};

// Create a new user account, save profile in Firestore, and sign out for Login
export const registerUser = async (email, password, name, phone) => {
  const cleanEmail = normalizeEmail(email);
  const cleanName = name.trim();
  const cleanPhone = phone.trim();

  isRegistering = true;
  try {
    // Create account in Firebase Auth
    const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    const user = userCredential.user;

    // Save user profile details in Firestore
    await setDoc(doc(db, 'users', user.uid), {
      uid: user.uid,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      address: '',
      isBlocked: false,
      createdAt: serverTimestamp(),
    });

    // Sign out immediately so customer logs in with matching credentials
    await signOut(auth);
    return user;
  } catch (error) {
    if (auth.currentUser) {
      try {
        await signOut(auth);
      } catch (signOutError) {
        console.error("Cleanup signOut error:", signOutError);
      }
    }
    console.error("Error in registerUser:", error);
    throw new Error(getFriendlyAuthError(error, 'register'));
  } finally {
    isRegistering = false;
  }
};

// Log in user with normalized email and block login if account is blocked
export const loginUser = async (email, password) => {
  const cleanEmail = normalizeEmail(email);
  try {
    // Sign in with email and password
    const userCredential = await signInWithEmailAndPassword(auth, cleanEmail, password);
    const user = userCredential.user;

    // Check blocked status in Firestore
    const userDoc = await getDoc(doc(db, 'users', user.uid));

    if (userDoc.exists()) {
      const data = userDoc.data();
      if (data.isBlocked) {
        // Log out immediately if user is blocked
        await signOut(auth);
        throw new Error('Your account has been blocked. Contact support.');
      }
      return { ...user, ...data };
    }

    return user;
  } catch (error) {
    console.error("Error in loginUser:", error);
    if (error?.code) {
      throw new Error(getFriendlyAuthError(error, 'login'));
    }
    throw error;
  }
};

// Sign out the current user
export const logoutUser = async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Error in logoutUser:", error);
    throw error;
  }
};

// Send a password reset link by email
export const resetPassword = async (email) => {
  try {
    await sendPasswordResetEmail(auth, normalizeEmail(email));
  } catch (error) {
    console.error("Error in resetPassword:", error);
    throw new Error(getFriendlyAuthError(error, 'reset'));
  }
};
