// manages user login and profile information,
//  checks login status, updates user details from Firebase
// shares this information with all screens of the app.

// Imports
import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import Toast from 'react-native-toast-message';
import { auth, db } from '../firebase/config';
import { logoutUser, isRegistrationInProgress } from '../firebase/authService';
import { removePushToken } from '../firebase/notificationService';

// Create auth context
const AuthContext = createContext();

// Provider that tracks login state and live user profile
export const AuthProvider = ({ children }) => {
  // User account, Firestore profile, and loading state
  const [currentUser, setCurrentUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  // Whose profile has been asked for. With bad internet the app does not wait for it longer than 5 seconds.
  const [profileFor, setProfileFor] = useState(null);

  // Listen to login/logout changes and user's Firestore profile
  useEffect(() => {
    let unsubscribeDoc = null;
    let timer;

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      // Ignore temporary session while Sign Up creates account and signs out
      if (isRegistrationInProgress()) {
        return;
      }
      clearTimeout(timer);
      // Stop listening to the previous account's profile
      if (unsubscribeDoc) {
        unsubscribeDoc();
        unsubscribeDoc = null;
      }
      if (user) {
        // Load live profile data when logged in
        setCurrentUser(user);
        setUserData(null);
        const finish = () => { clearTimeout(timer); setProfileFor(user.uid); setLoading(false); };
        timer = setTimeout(finish, 5000);
        unsubscribeDoc = onSnapshot(doc(db, 'users', user.uid), (userDoc) => {
          const data = userDoc.exists() ? userDoc.data() : null;
          // Blocking an account in the admin panel also ends a session that is already open
          if (data?.isBlocked) {
            Toast.show({ type: 'error', text1: 'Account Blocked', text2: 'Your account has been blocked. Contact support.' });
            logoutUser().catch(() => { });
            return;
          }
          setUserData(data);
          finish();
        }, (error) => {
          console.error("Error fetching user data:", error);
          finish();
        });
      } else {
        // Clear data and stop listener on logout
        setCurrentUser(null);
        setUserData(null);
        setProfileFor(null);
        setLoading(false);
      }
    });

    // Clean up listeners on unmount
    return () => {
      clearTimeout(timer);
      unsubscribeAuth();
      if (unsubscribeDoc) unsubscribeDoc();
    };
  }, []);

  // Sign out current user
  const logout = async () => {
    try {
      // This phone must stop receiving this account's alerts. Do not wait long: when
      // the phone is offline this write only finishes after reconnecting.
      if (currentUser?.uid && userData?.pushToken) {
        await Promise.race([
          removePushToken(currentUser.uid),
          new Promise(resolve => setTimeout(resolve, 2000)),
        ]);
      }
      await logoutUser();
    } catch (error) {
      console.error("Logout error:", error);
      Toast.show({ type: 'error', text1: 'Logout Failed', text2: 'Please try again.' });
    }
  };

  // Shared auth data and logout function
  const value = {
    currentUser,
    userData,
    loading,
    isProfileReady: Boolean(currentUser) && profileFor === currentUser.uid,
    logout
  };

  // It shares login information 
  // or  functions with all components inside AuthProvider.
  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// allows other screens to access
// user's login information orfunctions.
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// Export auth context
export default AuthContext;
