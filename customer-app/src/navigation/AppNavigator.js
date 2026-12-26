// after login , all screens ,parts navigation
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

// Create stack navigator
const Stack = createStackNavigator();

// Main app screen stack
const AppNavigator = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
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
    </Stack.Navigator>
  );
};

// Export main navigator
export default AppNavigator;

