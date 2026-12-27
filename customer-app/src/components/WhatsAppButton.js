// "Ask on WhatsApp". Shown only when the bakery has entered its number.
import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import COLORS from '../constants/colors';
import { useShopSettings } from '../hooks/useShopSettings';
import { openWhatsApp, whatsappUrl } from '../utils/whatsapp';

const WhatsAppButton = ({ label = 'Ask on WhatsApp', message = 'Assalam o Alaikum, ', style }) => {
  const settings = useShopSettings();
  if (!whatsappUrl(settings)) return null;
  return (
    <TouchableOpacity accessibilityRole="button" style={[styles.button, style]} onPress={() => openWhatsApp(settings, message)}>
      <Ionicons name="logo-whatsapp" size={20} color={COLORS.primaryDark} />
      <Text style={styles.text}>{label}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, paddingHorizontal: 20, borderRadius: 24, borderWidth: 1, borderColor: COLORS.primary, backgroundColor: COLORS.white },
  text: { marginLeft: 8, flexShrink: 1, fontSize: 15, fontWeight: '600', color: COLORS.primaryDark },
});
export default WhatsAppButton;
