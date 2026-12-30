// The bakery's official numbers in one place, and what has to be paid in advance.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import COLORS from '../constants/colors';
import { SIZES } from '../constants/theme';
import { useShopSettings } from '../hooks/useShopSettings';
import { ACCOUNT_WORDS, FRAUD_WORDS, replyTimes } from '../utils/shopFacts';
import GlassCard from './GlassCard';

export const AdvanceCard = ({ order }) => {
  const open = (Number(order?.advanceRequired) || 0) - (Number(order?.advancePaid) || 0);
  if (open <= 0 || ['cancelled', 'rejected', 'delivered'].includes(order.status)) return null;
  return (
    <GlassCard style={styles.card}>
      <Text style={styles.title}>Please pay PKR {open.toLocaleString()} in advance</Text>
      <Text style={styles.text}>We start when the money has arrived. Write your order number with the payment and send us the transaction ID in the chat. We look into our account ourselves, a screenshot alone is not enough.</Text>
      <Text style={styles.text}>{ACCOUNT_WORDS}</Text>
      <Text style={styles.strong}>{FRAUD_WORDS}</Text>
    </GlassCard>
  );
};

export const OfficialContacts = () => {
  const settings = useShopSettings();
  return (
    <GlassCard style={styles.card}>
      <Text style={styles.title}>Our Official Contacts</Text>
      {[['WhatsApp (fastest reply)', settings.whatsapp], ['Phone calls', settings.phone], ['Email', settings.email], ['We answer', replyTimes(settings)]].filter(([, value]) => value).map(([label, value]) => (
        <Text key={label} selectable style={styles.text}>{label}: {String(value)}</Text>
      ))}
      <Text style={styles.strong}>{FRAUD_WORDS}</Text>
    </GlassCard>
  );
};

const styles = StyleSheet.create({
  card: { padding: SIZES.spacingMd, marginVertical: SIZES.spacingMd },
  title: { fontSize: 16, fontWeight: 'bold', color: COLORS.primaryDark, marginBottom: 8 },
  text: { fontSize: 14, color: COLORS.black, lineHeight: 20, marginBottom: 6 },
  strong: { fontSize: 14, fontWeight: 'bold', color: COLORS.black, marginBottom: 6 },
});
