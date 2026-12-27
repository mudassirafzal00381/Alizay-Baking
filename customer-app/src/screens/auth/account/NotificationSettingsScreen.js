// Notifications: order and chat messages, and offers as a separate choice

import React, { useCallback, useState } from 'react';
import { Linking, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { doc, setDoc } from 'firebase/firestore';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { useAuth } from '../../../context/AuthContext';
import { db } from '../../../firebase/config';
import { getPushPermission, registerPushToken, requestNotificationPermission } from '../../../firebase/notificationService';
import GlassCard from '../../../components/GlassCard';
import { needsLogin } from '../../../components/LoginPrompt';
import COLORS from '../../../constants/colors';
import { SIZES } from '../../../constants/theme';

const CHOICES = [
  { key: 'notificationsEnabled', label: 'My orders and chat', text: 'When your order is confirmed, on its way or delivered, and when the bakery writes to you.' },
  { key: 'offersEnabled', label: 'Offers and news', text: 'Now and then a new cake or an offer. You can switch this off at any time.' },
  { key: 'whatsappOffers', label: 'Offers on WhatsApp', text: 'Now and then an offer on your WhatsApp number. Messages about your orders are a separate choice at the checkout.' },
];

function NotificationSettingsScreen() {
  const navigation = useNavigation();
  const { currentUser, userData } = useAuth();
  const [permission, setPermission] = useState('none');
  const [saving, setSaving] = useState('');
  // Offers are off until the customer asks for them
  const isOn = { notificationsEnabled: userData?.notificationsEnabled !== false, offersEnabled: userData?.offersEnabled === true, whatsappOffers: userData?.whatsappOffers === true };

  useFocusEffect(useCallback(() => { getPushPermission().then(setPermission); }, []));

  const change = async (key, value) => {
    setSaving(key);
    try {
      await setDoc(doc(db, 'users', currentUser.uid), { [key]: value }, { merge: true });
      if (value && key !== 'whatsappOffers' && await requestNotificationPermission()) await registerPushToken(currentUser.uid);
      setPermission(await getPushPermission());
    } catch (error) {
      console.error('Notification settings:', error);
      Toast.show({ type: 'error', text1: 'Not saved', text2: 'Please check your internet and try again.' });
    } finally {
      setSaving('');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Go back" onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
        <View style={{ width: 40 }} />
      </View>
      <View style={styles.content}>
        <GlassCard style={styles.card}>
          {CHOICES.map(({ key, label, text }) => (
            <View key={key} style={styles.row}>
              <View style={styles.words}>
                <Text style={styles.label}>{label}</Text>
                <Text style={styles.text}>{text}</Text>
              </View>
              <Switch accessibilityLabel={label} value={isOn[key]} disabled={saving !== ''} onValueChange={(value) => change(key, value)} trackColor={{ true: COLORS.primary, false: '#d1d1d6' }} thumbColor={COLORS.white} />
            </View>
          ))}
        </GlassCard>
        {permission === 'blocked' && (isOn.notificationsEnabled || isOn.offersEnabled) && (
          <TouchableOpacity style={styles.notice} onPress={() => Linking.openSettings().catch(() => { })}>
            <Text style={styles.noticeText}>Your phone does not allow notifications from this app. Tap here to open the phone settings.</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SIZES.spacingMd, paddingVertical: SIZES.spacingSm },
  backBtn: { padding: 8 },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.primaryDark },
  content: { padding: SIZES.spacingMd },
  card: { padding: SIZES.spacingMd },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: SIZES.spacingMd },
  words: { flex: 1, marginRight: SIZES.spacingMd },
  label: { fontSize: 16, fontWeight: '600', color: COLORS.black, marginBottom: 4 },
  text: { fontSize: 13, color: COLORS.gray, lineHeight: 19 },
  notice: { marginTop: SIZES.spacingMd, padding: SIZES.spacingMd, borderRadius: SIZES.radiusMd, backgroundColor: COLORS.accentLight },
  noticeText: { fontSize: 14, color: COLORS.black, lineHeight: 20 },
});

export default needsLogin(NotificationSettingsScreen, { icon: 'notifications-outline', title: 'Notifications', text: 'Log in to choose what we may tell you about.' });
