// displays a notification banner at the top of the Alizay Baking app 
// when the internet connection is lost or restored.
//  It shows "No internet connection" when offline and "Back online!" 
// when the internet reconnects. 
// The banner appears and disappears with a sliding animation.

// Imports
import React, { useEffect, useRef, useState } from 'react';
import { Text, StyleSheet, Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import COLORS from '../constants/colors';
import { SHADOWS } from '../constants/theme';

// Network status banner component
const NetworkBanner = () => {
  // Connection flag, previous offline state, slide animation, and safe area
  const { isConnected } = useNetworkStatus();
  const [wasDisconnected, setWasDisconnected] = useState(false);
  const slideAnim = useRef(new Animated.Value(-100)).current;
  const insets = useSafeAreaInsets();

  // Slide banner in when offline and hide 2s after reconnecting
  useEffect(() => {
    if (!isConnected) {
      setWasDisconnected(true);
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
      }).start();
    } else if (wasDisconnected && isConnected) {
      // Show "Back online" briefly before hiding
      const timer = setTimeout(() => {
        Animated.timing(slideAnim, {
          toValue: -100,
          duration: 300,
          useNativeDriver: true,
        }).start(() => {
          setWasDisconnected(false);
        });
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [isConnected, wasDisconnected]);

  // Hide banner completely when normally online
  if (isConnected && !wasDisconnected) return null;

  // Choose green online or red offline look
  const isOnlineBanner = isConnected && wasDisconnected;
  const bgColor = isOnlineBanner ? COLORS.success : COLORS.error;
  const text = isOnlineBanner ? '✅ Back online!' : '📡 No internet connection';

  // Animated top banner
  return (
    <Animated.View
      style={[
        styles.container,
        { backgroundColor: bgColor, transform: [{ translateY: slideAnim }], paddingTop: insets.top || 40 },
      ]}
    >
      <Text style={styles.text}>{text}</Text>
    </Animated.View>
  );
};

// Banner styles
const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 999,
    paddingBottom: 10,
    justifyContent: 'flex-end',
    alignItems: 'center',
    ...SHADOWS.light,
  },
  text: {
    color: COLORS.white,
    fontWeight: 'bold',
    fontSize: 14,
  }
});

// Export network banner
export default NetworkBanner;
