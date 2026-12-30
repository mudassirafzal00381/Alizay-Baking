// The bakery's official numbers and accounts in one place, and what has to be paid in advance.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import COLORS from '../constants/colors';
import { SIZES } from '../constants/theme';
import { useShopSettings } from '../hooks/useShopSettings';
import GlassCard from './GlassCard';

const accountsOf = (settings) => String(settings.paymentAccounts || '').split('\n').map((line) => line.trim()).filter(Boolean);
const Accounts = ({ settings }) => {
  const accounts = accountsOf(settings);
  return (
    <>
      <Text style={styles.strong}>We never ask for your OTP or PIN.</Text>
      {accounts.length > 0 && <Text style={styles.text}>Pay only to these accounts:</Text>}
      {accounts.map((line) => <Text key={line} selectable style={styles.account}>{line}</Text>)}
    </>
  );
};

export const AdvanceCard = ({ order }) => {
  const settings = useShopSettings();
  const open = (Number(order?.advanceRequired) || 0) - (Number(order?.advancePaid) || 0);
  if (open <= 0 || ['cancelled', 'rejected', 'delivered'].includes(order.status)) return null;
  return (
    <GlassCard style={styles.card}>
      <Text style={styles.title}>Please pay PKR {open.toLocaleString()} in advance</Text>
      <Text style={styles.text}>We start when the money has arrived. Write your order number with the payment and send us the transaction ID in the chat. We look into our account ourselves, a screenshot alone is not enough.</Text>
      {accountsOf(settings).length === 0 && <Text style={styles.text}>We tell you our payment account when we confirm your order.</Text>}
      <Accounts settings={settings} />
    </GlassCard>
  );
};

export const OfficialContacts = () => {
  const settings = useShopSettings();
  return (
    <GlassCard style={styles.card}>
      <Text style={styles.title}>Our Official Contacts</Text>
      {[['Phone', settings.phone], ['WhatsApp', settings.whatsapp], ['Email', settings.email]].filter(([, value]) => value).map(([label, value]) => (
        <Text key={label} selectable style={styles.text}>{label}: {String(value)}</Text>
      ))}
      <Accounts settings={settings} />
      <Text style={styles.text}>Somebody else asks for money in our name? Do not pay, and tell us in the chat.</Text>
    </GlassCard>
  );
};

const styles = StyleSheet.create({
  card: { padding: SIZES.spacingMd, marginVertical: SIZES.spacingMd },
  title: { fontSize: 16, fontWeight: 'bold', color: COLORS.primaryDark, marginBottom: 8 },
  text: { fontSize: 14, color: COLORS.black, lineHeight: 20, marginBottom: 6 },
  strong: { fontSize: 14, fontWeight: 'bold', color: COLORS.black, marginBottom: 6 },
  account: { fontSize: 14, fontWeight: '600', color: COLORS.black, marginBottom: 4 },
});
