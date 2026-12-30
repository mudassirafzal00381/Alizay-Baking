// Terms & Conditions-RULES

import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useShopSettings } from '../../hooks/useShopSettings';
import { ACCOUNT_WORDS, CANCEL_WORDS, CASH_WORDS, CHANGE_WORDS, daysWords, DEPOSIT_BACK, depositWords, leadWords, OUTSIDE, POLICY_DATE, PROBLEM_WORDS, whereWords } from '../../utils/shopFacts';
import { deliveryWords } from '../../utils/shopWords';
import COLORS from '../../constants/colors';
import { SIZES } from '../../constants/theme';


export default function TermsScreen() {
  const navigation = useNavigation();
  const settings = useShopSettings();

  //  UI
  // TEXT
  // Terms & Conditions screen layout
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Top header bar with Back button and page title */}
      <View style={styles.header}>
        {/* Go back to Account screen */}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Terms & Conditions</Text>
        {/* Empty spacer to keep title centered */}
        <View style={{ width: 40 }} />
      </View>

      {/* Scrollable Terms & Conditions text sections */}
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Terms last updated date */}
        <Text style={styles.lastUpdated}>In force from {POLICY_DATE}. For orders placed before that day, the earlier rules apply.</Text>

        {/* Section 1: Rules for placing and confirming orders */}
        <Text style={styles.heading}>1. Order Placement and Confirmation</Text>
        <Text style={styles.paragraph}>
          By placing an order through the Alizay Baking App, you agree to these Terms and Conditions. Orders are only considered confirmed once you receive an official confirmation notification and the status changes to "Confirmed". We reserve the right to cancel any order prior to confirmation.
        </Text>

        {/* Section 2: No return or refund policy for baked goods */}
        <Text style={styles.heading}>2. Cancelling, Changes and Refunds</Text>
        <Text style={styles.paragraph}>
          {CANCEL_WORDS} {CHANGE_WORDS}
          {'\n\n'}{depositWords(settings) ? `${DEPOSIT_BACK} ` : ''}{PROBLEM_WORDS}
        </Text>

        {/* Section 3: Advance notice and rules for custom cakes */}
        <Text style={styles.heading}>3. Custom Order Terms</Text>
        <Text style={styles.paragraph}>
          {leadWords(settings)} {daysWords(settings)} The final design may vary slightly from reference images provided, as each cake is handcrafted.
        </Text>

        {/* Section 4: Delivery area, fee, and timing policy */}
        <Text style={styles.heading}>4. Delivery Policy</Text>
        <Text style={styles.paragraph}>
          {deliveryWords(settings)} {whereWords(settings)} {OUTSIDE} While we strive to deliver within the selected time slot, delays may occur due to traffic or weather conditions.
        </Text>

        {/* Section 5: Cash on Delivery payment rules */}
        <Text style={styles.heading}>5. Payment Terms</Text>
        <Text style={styles.paragraph}>
          {CASH_WORDS} {depositWords(settings) ? `${depositWords(settings)} The rest you pay in cash. ${ACCOUNT_WORDS} ` : ''}Never give anybody your OTP or PIN.
        </Text>

        {/* Section 6: Keeping customer account details accurate and safe */}
        <Text style={styles.heading}>6. User Account Responsibility</Text>
        <Text style={styles.paragraph}>
          You are responsible for maintaining the confidentiality of your account information and for all activities under your account. Ensure your delivery address and contact number are accurate to avoid delivery issues.
        </Text>

        {/* Section 7: What nobody may write or send; the stores ask for this */}
        <Text style={styles.heading}>7. Reviews, Messages and Pictures</Text>
        <Text style={styles.paragraph}>
          Reviews must be true and about your own order. Not allowed in reviews, messages or pictures: insults, threats, hatred, sexual or violent content, adverts, private details of other people, and pictures that you may not use. We read every review before others can see it. You can report a review in the app, and we remove what breaks these rules and can block the account behind it.
        </Text>

        {/* Extra space at bottom of page */}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// Terms & Conditions screen styles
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
