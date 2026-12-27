// Terms & Conditions-RULES

import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useShopSettings } from '../../hooks/useShopSettings';
import { customWords, deliveryWords } from '../../utils/shopWords';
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
        <Text style={styles.lastUpdated}>Last Updated: Dec 27, 2026</Text>

        {/* Section 1: Rules for placing and confirming orders */}
        <Text style={styles.heading}>1. Order Placement and Confirmation</Text>
        <Text style={styles.paragraph}>
          By placing an order through the Alizay Baking App, you agree to these Terms and Conditions. Orders are only considered confirmed once you receive an official confirmation notification and the status changes to "Confirmed". We reserve the right to cancel any order prior to confirmation.
        </Text>

        {/* Section 2: No return or refund policy for baked goods */}
        <Text style={styles.heading}>2. Returns and Refunds</Text>
        <Text style={styles.paragraph}>
          Due to the perishable nature of our products, all orders are final once confirmed. We do not take baked goods back. If you have paid an advance and cancel in time, or if we cannot make your order, you get the advance back. If you have an issue with the quality of your received item, please contact us via the Chat feature within 2 hours of delivery for assistance.
        </Text>

        {/* Section 3: Advance notice and rules for custom cakes */}
        <Text style={styles.heading}>3. Custom Order Terms</Text>
        <Text style={styles.paragraph}>
          {customWords(settings)} The final design may vary slightly from reference images provided, as each cake is handcrafted. Changes to custom orders cannot be made within 12 hours of the scheduled delivery time.
        </Text>

        {/* Section 4: Delivery area, fee, and timing policy */}
        <Text style={styles.heading}>4. Delivery Policy</Text>
        <Text style={styles.paragraph}>
          We deliver within the specified city limits. {deliveryWords(settings)} While we strive to deliver within the selected time slot, delays may occur due to traffic or weather conditions.
        </Text>

        {/* Section 5: Cash on Delivery payment rules */}
        <Text style={styles.heading}>5. Payment Terms</Text>
        <Text style={styles.paragraph}>
          We accept Cash on Delivery (COD): you pay at the time of delivery or bakery pickup. For custom cakes and large orders we can ask for a part in advance. You see the amount before you agree. Pay it only to the accounts shown in the app, and never give anybody your OTP or PIN.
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
