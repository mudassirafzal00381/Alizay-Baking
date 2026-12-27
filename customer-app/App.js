// controls app. It sets up notifications, 
// navigation, login, cart, favorites, internet status,
//  and error handling. The menu opens without a login; pages that belong
// to an account ask for it themselves.
//  Finally, it displays the app on the mobile screen.

// Import React, navigation, and UI
import React, { useEffect, useRef } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar, LogBox, View, ActivityIndicator } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { COLORS } from './src/constants/colors';

// nor app ,only cmd 
LogBox.ignoreLogs([
  '`expo-notifications` functionality is not fully supported in Expo Go',
  '`new NativeEventEmitter()` was called with a non-null argument without the required',
  'setLayoutAnimationEnabledExperimental is currently a no-op',
  'InteractionManager has been deprecated',
  'InteractionManager has been removed',
  'ExpoTopicSubscription',
  'Cannot find native module',
  'expo-notifications',
  'Notifications',
  '@firebase/firestore',
]);


import { AuthProvider, useAuth } from './src/context/AuthContext';
import { CartProvider } from './src/context/CartContext';
import { FavoritesProvider } from './src/context/FavoritesContext';
import AppNavigator from './src/navigation/AppNavigator';
import { linking } from './src/navigation/linking';
import { navigationRef } from './src/navigation/navigationRef';
import { initNotifications } from './src/firebase/notificationService';
import { watchForCrashes } from './src/utils/problems';
import { countStep } from './src/utils/steps';
import AppGate from './src/components/AppGate';
import NetworkBanner from './src/components/NetworkBanner';
import ErrorBoundary from './src/components/ErrorBoundary';
import TestBanner from './src/components/TestBanner';

watchForCrashes();

const RootNavigator = () => {
  const { currentUser, loading } = useAuth();
  const uid = currentUser?.uid || null;
  const lastUid = useRef(uid);

  // After a logout nothing of the old account may stay open behind the first page
  useEffect(() => {
    if (lastUid.current && !uid && navigationRef.isReady()) navigationRef.resetRoot({ index: 0, routes: [{ name: 'MainTabs' }] });
    lastUid.current = uid;
  }, [uid]);

  // Show loading spinner while checking auth
  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.white }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  // Customers who are signed in go straight to Home, others see the welcome first
  return (
    <NavigationContainer ref={navigationRef} linking={linking}>
      <AppNavigator initialRouteName={currentUser ? 'MainTabs' : 'Splash'} />
    </NavigationContainer>
  );
};

// When the app opens, React runs initNotifications() to set up notifications.
export default function App() {
  useEffect(() => {
    initNotifications();
    countStep('visit');
  }, []);

  // connect these features with app
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ErrorBoundary>
          <AuthProvider>
            <CartProvider>
              <FavoritesProvider>
                <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
                <NetworkBanner />
                <AppGate>
                  <RootNavigator />
                </AppGate>
                <TestBanner />
                <Toast position="top" topOffset={60} />
              </FavoritesProvider>
            </CartProvider>
          </AuthProvider>
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
