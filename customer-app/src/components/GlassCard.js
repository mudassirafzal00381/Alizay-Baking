// reusable Glass Card component in the Alizay Baking app. 
// It displays content inside a card with a soft shadow, rounded corners
//  and a light background.
//  The card can also be clickable if an onPress function is provided. 
// It can be reused to display different content throughout the app.

// Imports
import React from 'react';
import { StyleSheet, View, TouchableOpacity } from 'react-native';
import { COLORS } from '../constants/colors';
import { SHADOWS } from '../constants/theme';

// Glass card component
const GlassCard = ({ children, style, onPress }) => {
  // Use tappable container if onPress is passed
  const Container = onPress ? TouchableOpacity : View;

  return (
    <Container
      style={[styles.card, SHADOWS.light, style]}
      onPress={onPress}
      activeOpacity={onPress ? 0.8 : 1}
    >
      {children}
    </Container>
  );
};

// Card styles
const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    borderRadius: 16,
    padding: 16,
    // Soft translucent box look in React Native
    overflow: 'hidden',
  },
});

// Export glass card
export default GlassCard;
