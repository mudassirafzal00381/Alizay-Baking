// Bottom bar navigation 
//  Home, Messages, Cart, Account
// hide top header from other 
// make bottom tabs ,style colour
// add bottom tab navigator


import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';
import { useCart } from '../context/CartContext';

// Tab screens
import HomeScreen from '../screens/home/HomeScreen';
import CartScreen from '../screens/cart/CartScreen';
import AccountScreen from '../screens/auth/account/AccountScreen';
import MessageScreen from '../screens/chat/MessageScreen';

// Create bottom tab navigator
const Tab = createBottomTabNavigator();

// Main bottom tab bar component
const BottomTabNavigator = () => {
  // Cart item count and phone safe-area insets
  const { cartCount } = useCart();
  const insets = useSafeAreaInsets();


  // creates bottom tab navigation 
  // hides the top header from all tab screens.
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,


        // displays different icons - icon style , colour 
        // active or in active 
        tabBarIcon: ({ focused, color }) => {
          let iconName;
          if (route.name === 'HomeTab') iconName = focused ? 'home' : 'home-outline';
          else if (route.name === 'MessagesTab') iconName = focused ? 'chatbubble' : 'chatbubble-outline';
          else if (route.name === 'CartTab') iconName = focused ? 'cart' : 'cart-outline';
          else if (route.name === 'AccountTab') iconName = focused ? 'person' : 'person-outline';
          return <Ionicons name={iconName} size={24} color={color} />;
        },
        tabBarActiveTintColor: COLORS.primaryDark,
        tabBarInactiveTintColor: COLORS.gray,

        //  bottom tab bar's height and spacing according phone screen
        tabBarStyle: [
          styles.tabBar,
          {
            height: 60 + Math.max(insets.bottom, 10),
            paddingBottom: 8 + Math.max(insets.bottom, 0),
          }
        ],
        tabBarLabelStyle: styles.tabLabel,
      })}
    >
      {/* adds Home screen to  bottom tab navigation */}
      {/* displays its label as Home */}

      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{ tabBarLabel: 'Home' }}
      />
      {/* Live chat tab */}
      <Tab.Screen
        name="MessagesTab"
        component={MessageScreen}
        options={{ tabBarLabel: 'Messages' }}
      />
      {/* Cart tab with item count badge */}
      <Tab.Screen
        name="CartTab"
        component={CartScreen}
        options={{
          tabBarLabel: 'Cart',
          tabBarBadge: cartCount > 0 ? cartCount : undefined,
          tabBarBadgeStyle: styles.cartBadge,
        }}
      />
      {/* Account profile tab */}
      <Tab.Screen
        name="AccountTab"
        component={AccountScreen}
        options={{ tabBarLabel: 'Account' }}
      />
    </Tab.Navigator>
  );
};

// Bottom tab bar styles
const styles = StyleSheet.create({
  // Bar background, border, and shadow
  tabBar: {
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.lightGray,
    paddingTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 10,
  },
  // Tab label text
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: -4,
  },
  // circle Red cart count badge
  cartBadge: {
    backgroundColor: COLORS.error,
    fontSize: 10,
    fontWeight: 'bold',
  },
});

// Export bottom tabs
export default BottomTabNavigator;
