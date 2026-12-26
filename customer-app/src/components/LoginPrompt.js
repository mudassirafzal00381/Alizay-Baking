// Shown inside a page that belongs to an account, while nobody is signed in.
// The menu, products, prices and the cart never need a login.

import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import COLORS from '../constants/colors';
import { SIZES } from '../constants/theme';
import EmptyState from './EmptyState';

export const LoginPrompt = ({ icon, title, text }) => {
  const navigation = useNavigation();
  const isTab = /Tab$/.test(useRoute()?.name || '');
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {!isTab && (
        <TouchableOpacity accessibilityLabel="Go back" style={styles.backBtn} onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('MainTabs'))}>
          <Ionicons name="arrow-back" size={24} color={COLORS.primaryDark} />
        </TouchableOpacity>
      )}
      <EmptyState icon={icon} title={title} subtitle={text} buttonLabel="Login" onButtonPress={() => navigation.navigate('Login')} />
      <TouchableOpacity style={styles.linkBtn} onPress={() => navigation.navigate('SignUp')}>
        <Text style={styles.linkText}>New here? Create an account</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
};

// const Page = needsLogin(MyPage, { icon, title, text })
export const needsLogin = (Screen, prompt) => {
  const WithLogin = (props) => {
    const { currentUser, isProfileReady } = useAuth();
    if (!currentUser) return <LoginPrompt {...prompt} />;
    if (!isProfileReady) return <View style={styles.waiting}><ActivityIndicator size="large" color={COLORS.primary} /></View>;
    return <Screen key={currentUser.uid} {...props} />;
  };
  WithLogin.displayName = `needsLogin(${Screen.name})`;
  return WithLogin;
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  waiting: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.white },
  backBtn: { padding: 8, marginHorizontal: SIZES.spacingMd, marginVertical: SIZES.spacingSm, alignSelf: 'flex-start' },
  linkBtn: { alignItems: 'center', padding: SIZES.spacingLg, marginBottom: SIZES.spacingLg },
  linkText: { color: COLORS.primaryDark, fontWeight: 'bold', fontSize: 15 },
});
