// First welcome screen when app opens 
// (Shows Alizay Baking logo for 2.5 seconds, 
// then goes to Login screen)



// Import React, gradient, and UI
import React, { useEffect } from 'react';
import { StyleSheet, View, Text, ActivityIndicator, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../../constants/colors';
import { useAuth } from '../../context/AuthContext';

// Main SplashScreen component
const SplashScreen = ({ navigation }) => {
  // Get auth loading state
  const { currentUser, loading } = useAuth();

  // Redirect to Login after delay
  useEffect(() => {
    // Wait 2.5 seconds then navigate based on auth state
    const timeout = setTimeout(() => {
      if (!loading) {
        // Go to Login screen when not authenticated
        navigation.replace('Login');
      }
    }, 2500);

    return () => clearTimeout(timeout);
  }, [loading, navigation]);

  return (
    <LinearGradient
      colors={[COLORS.white, COLORS.accentLight]}
      style={styles.container}
    >
      {/* LOGO */}
      <View style={styles.centerContent}>
        <Image
          source={require('../../../assets/logo.png')}
          style={styles.logoImage}
          resizeMode="contain"
        />
        {/* TEXT */}
        <Text style={styles.appName}>Alizay Baking</Text>
        <Text style={styles.tagline}>Freshly baked happiness 🎂</Text>
      </View>

      {/* Bottom loading spinner */}
      <View style={styles.footer}>
        <ActivityIndicator size="small" color={COLORS.primary} />
      </View>
    </LinearGradient>
  );
};

// Splash screen UI styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerContent: {
    alignItems: 'center',
  },
  logoImage: {
    width: 150,
    height: 150,
    marginBottom: 20,
  },
  appName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.black,
    marginBottom: 5,
  },
  tagline: {
    fontSize: 14,
    color: COLORS.gray,
  },
  footer: {
    position: 'absolute',
    bottom: 50,
  },
});

export default SplashScreen;
