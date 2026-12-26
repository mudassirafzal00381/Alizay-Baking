// Small red number circle shown on icons for unread alerts
//  hides the badge when the count is zero and 
// displays 99+ when notifications are more than 99.

// Imports
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import COLORS from '../constants/colors';

// Notification badge component
const NotificationBadge = ({ count, style }) => {
  // Hide badge when count is 0 or empty
  if (!count || count === 0) return null;

  // Show "99+" for numbers above 99
  const displayCount = count > 99 ? '99+' : count;

  // Red circle count pill
  return (
    <View style={[styles.badge, style]}>
      <Text style={styles.badgeText}>{displayCount}</Text>
    </View>
  );
};

// Badge styles
const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: COLORS.error,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: COLORS.white,
    zIndex: 10,
  },
  badgeText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: 'bold',
  }
});

// Export badge component
export default NotificationBadge;
