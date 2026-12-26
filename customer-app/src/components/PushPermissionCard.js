// Asks for notifications at a moment when they are useful, and says why.
// The phone's own question comes only after "Yes, tell me".

import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import { getPushPermission, registerPushToken, requestNotificationPermission } from '../firebase/notificationService';
import COLORS from '../constants/colors';
import { SIZES } from '../constants/theme';
import GlassCard from './GlassCard';

const KEY = '@push_not_now';

const PushPermissionCard = ({ text }) => {
  const { currentUser, userData } = useAuth();
  const uid = currentUser?.uid;
  const [visible, setVisible] = useState(false);
  const switchedOff = userData?.notificationsEnabled === false;

  useEffect(() => {
    let active = true;
    if (!uid || switchedOff) { setVisible(false); return undefined; }
    Promise.all([getPushPermission(), AsyncStorage.getItem(KEY).catch(() => null)]).then(([permission, notNow]) => {
      if (active) setVisible(permission === 'ask' && !notNow);
    });
    return () => { active = false; };
  }, [uid, switchedOff]);

  if (!visible) return null;
  const answer = async (yes) => {
    setVisible(false);
    if (!yes) await AsyncStorage.setItem(KEY, '1').catch(() => { });
    else if (await requestNotificationPermission()) await registerPushToken(uid);
  };
  return (
    <GlassCard style={styles.card}>
      <Text style={styles.title}>🔔 Shall we tell you?</Text>
      <Text style={styles.text}>{text}</Text>
      <View style={styles.row}>
        <TouchableOpacity style={styles.noBtn} onPress={() => answer(false)}><Text style={styles.noText}>Not now</Text></TouchableOpacity>
        <TouchableOpacity style={styles.yesBtn} onPress={() => answer(true)}><Text style={styles.yesText}>Yes, tell me</Text></TouchableOpacity>
      </View>
    </GlassCard>
  );
};

const styles = StyleSheet.create({
  card: { padding: SIZES.spacingMd, marginBottom: SIZES.spacingMd },
  title: { fontSize: 16, fontWeight: 'bold', color: COLORS.black, marginBottom: 4 },
  text: { fontSize: 14, color: COLORS.black, lineHeight: 20 },
  row: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', marginTop: SIZES.spacingMd },
  noBtn: { paddingVertical: 10, paddingHorizontal: 16 },
  noText: { color: COLORS.gray, fontWeight: '700' },
  yesBtn: { paddingVertical: 10, paddingHorizontal: 20, borderRadius: SIZES.radiusFull, backgroundColor: COLORS.primary },
  yesText: { color: COLORS.white, fontWeight: '700' },
});

export default PushPermissionCard;
