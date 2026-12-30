//  Privacy Policy - how customer data is kept safe)

import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { POLICY_DATE } from '../../utils/shopFacts';
import COLORS from '../../constants/colors';
import { SIZES } from '../../constants/theme';
import { useShopSettings } from '../../hooks/useShopSettings';


export default function PrivacyScreen() {
  const navigation = useNavigation();
  const settings = useShopSettings();

  //UI
  // TEXT
  // Privacy Policy screen layout

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Top header bar with Back button and page title */}
      <View style={styles.header}>
        {/* Go back to Account screen */}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Privacy Policy</Text>
        {/* Empty spacer to keep title centered */}
        <View style={{ width: 40 }} />
      </View>

      {/* Scrollable Privacy Policy text sections */}
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Policy last updated date */}
        <Text style={styles.lastUpdated}>In force from {POLICY_DATE}</Text>

        {/* Section 1: What personal details the app collects */}
        <Text style={styles.heading}>1. Data Collection</Text>
        <Text style={styles.paragraph}>
          We collect personal information necessary to process your orders and provide a seamless experience. This includes your name, email address, phone number, and delivery address with the landmark and map link, if you add them. If you allow notifications, we save a device push token to send you order updates. Pictures reach us only when you choose or take one yourself. We also keep what you ordered, your reviews, your messages in the chat, and what you paid: the amount, the way and the transaction ID, never a card number, OTP or PIN.
          {"\n"}{"\n"}You can see the menu and the prices without an account.
          {"\n"}{"\n"}When the app has an error, it sends us the kind of error, the place in the app, the phone system and the app version. This report contains nothing about you.
          {"\n"}{"\n"}We count how many people open the app, look at a product, the cart and the checkout. These are only daily numbers, without anything about you or your phone except whether it is Android or iPhone.
        </Text>

        {/* Section 2: How customer data is used for orders and chat */}
        <Text style={styles.heading}>2. How Your Data is Used</Text>
        <Text style={styles.paragraph}>
          Your data is used exclusively to:
          {"\n"}• Process and deliver your bakery orders.
          {"\n"}• Communicate with you regarding your order status.
          {"\n"}• Provide customer support via the in-app chat.
          {"\n"}• Send you offers, but only if you switch them on under Account, Notifications. You can switch them off again at any time.
          {"\n"}• Write to you on WhatsApp about an order, but only if you ask for it at the checkout.
        </Text>

        {/* Section 3: How data is safely stored on Firebase */}
        <Text style={styles.heading}>3. Data Storage and Security</Text>
        <Text style={styles.paragraph}>
          Your data is securely stored using Firebase (Google Cloud). We implement industry-standard security measures to protect your personal information from unauthorized access, alteration, or disclosure.
        </Text>

        {/* Section 4: Promise not to sell or share data with outsiders */}
        <Text style={styles.heading}>4. No Sharing with Third Parties</Text>
        <Text style={styles.paragraph}>
          Alizay Baking respects your privacy. We do not sell, trade, or otherwise transfer your personally identifiable information to outside parties. This does not include trusted third parties who assist us in operating our app (like Firebase), so long as those parties agree to keep this information confidential.
        </Text>

        {/* Section 5: Customer rights to view, edit, or delete data */}
        <Text style={styles.heading}>5. Your Rights</Text>
        <Text style={styles.paragraph}>
          You can see and change your details in the Account tab. You can delete your account yourself, in the app under Account, Delete My Account, or on our website. This removes your login, name, email, phone number, addresses, favourites, chat, pictures, reviews and custom cake requests.
          {"\n"}{"\n"}We keep the bills of your orders, with what was paid for them, for six years, because the tax laws of Pakistan ask for it, but without your name, phone number, email and address. An order that is still open keeps your details until it is finished.
          {"\n"}{"\n"}Our safety copies of the database are deleted by themselves after 14 weeks at the latest.
        </Text>

        {/* Section 6: How to contact the bakery about privacy */}
        <Text style={styles.heading}>6. Contact Information</Text>
        <Text style={styles.paragraph}>
          If you have any questions regarding this privacy policy, you may contact us using the in-app chat feature{settings.email ? ` or by emailing ${settings.email}` : ''}.
        </Text>

        {/* Extra space at bottom of page */}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// Privacy Policy screen styles
const styles = StyleSheet.create({
  // Main screen layout and top header bar styles
  container: { flex: 1, backgroundColor: COLORS.white },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: SIZES.spacingMd, paddingVertical: SIZES.spacingSm,
    borderBottomWidth: 1, borderBottomColor: COLORS.lightGray,
  },
  backBtn: { padding: 8 },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.primaryDark },
  // Scroll padding and text styles for dates, headings, and paragraphs
  scrollContent: { padding: SIZES.spacingLg },
  lastUpdated: { fontSize: 13, color: COLORS.gray, marginBottom: SIZES.spacingLg, fontStyle: 'italic' },
  heading: { fontSize: 16, fontWeight: 'bold', color: COLORS.primaryDark, marginBottom: 8, marginTop: 16 },
  paragraph: { fontSize: 14, color: COLORS.black, lineHeight: 22, marginBottom: SIZES.spacingMd },
});
