// all screens ,parts navigation. Everybody can look around; pages that need an
// account show a login button (components/LoginPrompt.js)
// App Navigator can include Bottom Tab Navigation.
// APP navigation system 
// ADDS screens to  stack navigation 

import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import BottomTabNavigator from './BottomTabNavigator';
import ProductListScreen from '../screens/products/ProductListScreen';
import ProductDetailScreen from '../screens/products/ProductDetailScreen';
import CustomCakeBuilderScreen from '../screens/products/CustomCakeBuilderScreen';
import AllCategoriesScreen from '../screens/products/AllCategoriesScreen';

// Checkout and order screens
import CheckoutScreen from '../screens/cart/CheckoutScreen';
import OrderConfirmationScreen from '../screens/orders/OrderConfirmationScreen';
import OrderTrackingScreen from '../screens/orders/OrderTrackingScreen';

// Chat, notifications, account, and help screens
import MessageScreen from '../screens/chat/MessageScreen';
import NotificationsScreen from '../screens/notifications/NotificationsScreen';
import OrderHistoryScreen from '../screens/auth/account/OrderHistoryScreen';
import FavoritesScreen from '../screens/auth/account/FavoritesScreen';
import RecentlyViewedScreen from '../screens/auth/account/RecentlyViewedScreen';
import SavedAddressesScreen from '../screens/auth/account/SavedAddressesScreen';
import FAQScreen from '../screens/misc/FAQScreen';
import TermsScreen from '../screens/misc/TermsScreen';
import PrivacyScreen from '../screens/misc/PrivacyScreen';
import NotificationSettingsScreen from '../screens/auth/account/NotificationSettingsScreen';
import DeleteAccountScreen from '../screens/auth/account/DeleteAccountScreen';

// Welcome, login and sign up
import SplashScreen from '../screens/auth/SplashScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import SignUpScreen from '../screens/auth/SignUpScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';

// Create stack navigator
const Stack = createStackNavigator();

// Main app screen stack
const AppNavigator = ({ initialRouteName }) => {
  return (
    <Stack.Navigator initialRouteName={initialRouteName} screenOptions={{ headerShown: false, cardStyle: { flex: 1 } }}>
      {/* Welcome, login and sign up */}
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="SignUp" component={SignUpScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />

      {/* Bottom tab bar (Home, Messages, Cart, Account) */}
      <Stack.Screen name="MainTabs" component={BottomTabNavigator} />

      {/* Product & category screens */}
      <Stack.Screen name="ProductList" component={ProductListScreen} />
      <Stack.Screen name="ProductDetail" component={ProductDetailScreen} />
      <Stack.Screen name="AllCategoriesScreen" component={AllCategoriesScreen} />
      <Stack.Screen name="CustomCakeBuilder" component={CustomCakeBuilderScreen} />

      {/* Checkout & order tracking screens */}
      <Stack.Screen name="CheckoutScreen" component={CheckoutScreen} />
      <Stack.Screen
        name="OrderConfirmationScreen"
        component={OrderConfirmationScreen}
        options={{ gestureEnabled: false }} // Prevent swipe back on iOS
      />
      <Stack.Screen name="OrderTrackingScreen" component={OrderTrackingScreen} />

      {/* Account favorites, history & address screens */}
      <Stack.Screen name="FavoritesScreen" component={FavoritesScreen} />
      <Stack.Screen name="RecentlyViewedScreen" component={RecentlyViewedScreen} />
      <Stack.Screen name="SavedAddressesScreen" component={SavedAddressesScreen} />

      {/* Chat, notifications, orders & legal screens */}
      <Stack.Screen name="MessageScreen" component={MessageScreen} />
      <Stack.Screen name="NotificationsScreen" component={NotificationsScreen} />
      <Stack.Screen name="OrderHistoryScreen" component={OrderHistoryScreen} />
      <Stack.Screen name="FAQScreen" component={FAQScreen} />
      <Stack.Screen name="TermsScreen" component={TermsScreen} />
      <Stack.Screen name="PrivacyScreen" component={PrivacyScreen} />
      <Stack.Screen name="NotificationSettingsScreen" component={NotificationSettingsScreen} />
      <Stack.Screen name="DeleteAccountScreen" component={DeleteAccountScreen} />
    </Stack.Navigator>
  );
};

// Export main navigator
export default AppNavigator;

