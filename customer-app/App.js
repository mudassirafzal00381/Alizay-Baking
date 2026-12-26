// controls app. It sets up notifications, 
// navigation, login, cart, favorites, internet status,
//  and error handling. It also checks whether the user is logged in 
// and opens the home screen or login screen accordingly.
//  Finally, it displays the app on the mobile screen.

// Import React, navigation, and UI
import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { Platform, StatusBar, LogBox, View, ActivityIndicator } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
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
import AuthNavigator from './src/navigation/AuthNavigator';
import AppNavigator from './src/navigation/AppNavigator';
import NetworkBanner from './src/components/NetworkBanner';
import ErrorBoundary from './src/components/ErrorBoundary';
import TestBanner from './src/components/TestBanner';

// Check if running inside ExpoGo
const checkIsExpoGo = () => {
  try {
    if (typeof isRunningInExpoGo === 'function' && isRunningInExpoGo()) {
      return true;
    }
  } catch (e) { }
  return (
    Constants.executionEnvironment === 'storeClient' ||
    Constants.appOwnership === 'expo'
  );
};

// Setup mobile push notifications safely
const initNotifications = async () => {
  // no device real,expo run -stop
  if (!Device.isDevice || checkIsExpoGo()) return;

  try {
    const Notifications = await import('expo-notifications');

    // set notification behavior 
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });

    // Create default Android notification channel
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
      });
    }
  } catch (e) {

  }
};

// Choose login or home navigator
const RootNavigator = () => {
  const { currentUser, loading } = useAuth();

  // Show loading spinner while checking auth
  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  // Show app or login screens,login?,logout?
  return (
    <NavigationContainer>
      {currentUser ? <AppNavigator /> : <AuthNavigator />}
    </NavigationContainer>
  );
};

// When the app opens, React runs initNotifications() to set up notifications.
export default function App() {
  useEffect(() => {
    initNotifications();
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
                <RootNavigator />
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
