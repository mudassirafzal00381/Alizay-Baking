// "Delete my account": says what is deleted and what stays, asks for the password, and deletes

import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { deleteMyAccount } from '../../../firebase/accountService';
import GlassCard from '../../../components/GlassCard';
import { needsLogin } from '../../../components/LoginPrompt';
import COLORS from '../../../constants/colors';
import { SIZES } from '../../../constants/theme';
import { confirmAction } from '../../../utils/dialog';

const DELETED = ['Your login, name, email and phone number', 'Saved addresses and favourites', 'Your chat with us and the pictures you sent', 'Your reviews and custom cake requests'];

function DeleteAccountScreen() {
  const navigation = useNavigation();
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const remove = async () => {
    setIsDeleting(true);
    setProblem('');
    try {
      const { openOrders } = await deleteMyAccount(password);
      // Signed out now: App.js goes back to Home by itself
      Toast.show({ type: 'success', text1: 'Account deleted', text2: openOrders > 0 ? 'Your open order will still be delivered.' : 'Your details have been removed.' });
    } catch (error) {
      setProblem(error.message);
      setIsDeleting(false);
    }
  };
  const handleDelete = () => {
    if (isDeleting) return;
    if (!password) { setProblem('Please enter your password.'); return; }
    confirmAction({ title: 'Delete account', message: 'This cannot be undone. Delete your account now?', confirmLabel: 'Delete', onConfirm: remove });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Go back" onPress={() => navigation.goBack()} style={styles.backBtn} disabled={isDeleting}>
          <Ionicons name="arrow-back" size={24} color={COLORS.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Delete Account</Text>
        <View style={{ width: 40 }} />
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <GlassCard style={styles.card}>
            <Text style={styles.heading}>What is deleted</Text>
            {DELETED.map((text) => <Text key={text} style={styles.text}>• {text}</Text>)}
            <Text style={styles.heading}>What stays</Text>
            <Text style={styles.text}>The bills of your orders, without your name, phone number or address. The tax laws ask us to keep them for six years.</Text>
            <Text style={styles.text}>An order that is still open is delivered as usual. After that, your details are removed from it too.</Text>
          </GlassCard>
          <Text style={styles.label}>Enter your password to be sure that it is you</Text>
          <TextInput style={styles.input} value={password} onChangeText={(text) => { setPassword(text); setProblem(''); }} placeholder="Password" placeholderTextColor={COLORS.gray} secureTextEntry autoCapitalize="none" />
          {problem ? <Text style={styles.problem}>{problem}</Text> : null}
          <TouchableOpacity style={[styles.deleteBtn, isDeleting && { opacity: 0.6 }]} onPress={handleDelete} disabled={isDeleting}>
            {isDeleting ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.deleteText}>Delete My Account</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SIZES.spacingMd, paddingVertical: SIZES.spacingSm },
  backBtn: { padding: 8 },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.primaryDark },
  content: { padding: SIZES.spacingMd, paddingBottom: 60 },
  card: { padding: SIZES.spacingMd, marginBottom: SIZES.spacingLg },
  heading: { fontSize: 16, fontWeight: 'bold', color: COLORS.primaryDark, marginTop: 8, marginBottom: 6 },
  text: { fontSize: 14, color: COLORS.black, lineHeight: 22, marginBottom: 4 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.black, marginBottom: 8 },
  input: { borderWidth: 1, borderColor: COLORS.lightGray, borderRadius: SIZES.radiusMd, padding: 14, fontSize: 16, color: COLORS.black },
  problem: { color: COLORS.error, marginTop: 8, fontSize: 14 },
  deleteBtn: { marginTop: SIZES.spacingLg, backgroundColor: COLORS.error, borderRadius: SIZES.radiusFull, paddingVertical: 16, alignItems: 'center' },
  deleteText: { color: COLORS.white, fontWeight: 'bold', fontSize: 16 },
});

export default needsLogin(DeleteAccountScreen, { icon: 'person-remove-outline', title: 'Delete account', text: 'Please log in to the account that you want to delete.' });
