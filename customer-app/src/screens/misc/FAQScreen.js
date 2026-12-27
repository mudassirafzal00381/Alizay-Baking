// FAQs & Support, questions and answers , customer taps 


import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, LayoutAnimation, UIManager, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import COLORS from '../../constants/colors';
import { SIZES, SHADOWS } from '../../constants/theme';
import { useShopSettings } from '../../hooks/useShopSettings';
import { customWords, deliveryWords } from '../../utils/shopWords';
import WhatsAppButton from '../../components/WhatsAppButton';
import { OfficialContacts } from '../../components/SafePayment';

// Turn on smooth expand/collapse animation support for Android phones
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// List of common bakery questions, answers,
//  and icons shown on the Help Center screen
const questions = (settings) => [
  // Question 1: How to place a custom order
  {
    icon: 'color-palette-outline',
    q: 'How do I place a custom order?',
    a: 'Go to Home and click on the "Create Your Dream Order" banner under "Design Custom Cakes". You can build custom cakes, cupcakes, donuts, and more. Submit your request, and our admin will provide a custom quote!'
  },
  // Question 2: Advance booking time
  {
    icon: 'time-outline',
    q: 'How early should I order?',
    a: `Standard items require a few hours notice; a product that needs longer says so on its page. ${customWords(settings)}`
  },
  // Question 3: Delivery options
  {
    icon: 'bicycle-outline',
    q: 'What are the delivery options?',
    a: `${deliveryWords(settings)} Collecting it from the bakery is free. You see the fee before you order.`
  },
  // Question 4: Cash on Delivery payment
  {
    icon: 'card-outline',
    q: 'What payment methods do you accept?',
    a: 'We accept Cash on Delivery (COD). You can pay in cash when you receive your order. For custom cakes and large orders we can ask for a part in advance; you see that before you order.'
  },
  // Question 5: Cancelling an order
  {
    icon: 'close-circle-outline',
    q: 'Can I cancel my order?',
    a: 'Yes, until the bakery has confirmed it: open the order and tap "Cancel Order". After that we buy fresh ingredients and start baking, so please chat with us if something has changed.'
  },
  // Question 6: Tracking an order
  {
    icon: 'location-outline',
    q: 'How do I track my order?',
    a: 'Go to Account → Orders. Here you can view the real-time status of your order (e.g., Placed, Confirmed, Delivered).'
  },
  // Question 7: Reordering favorite items
  {
    icon: 'refresh-outline',
    q: 'Can I reorder something I loved?',
    a: 'Yes! Simply go to Account → Orders, find your past order, and if the items are still available, you can easily re-add them to your cart.'
  }
];


export default function FAQScreen() {
  const navigation = useNavigation();
  const faqs = questions(useShopSettings());
  const [expandedIndex, setExpandedIndex] = useState(null);

  // Smoothly open the tapped question card, or close it if already open
  const toggleExpand = (index) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedIndex(expandedIndex === index ? null : index);
  };

  // UI
  // TEXT
  // Help Center screen layout
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Top header bar with Back button and screen title */}
      <View style={styles.header}>
        {/* Go back to previous screen */}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Help Center</Text>
        {/* Empty spacer to keep title centered */}
        <View style={{ width: 40 }} />
      </View>

      {/* Scrollable Help Center page content */}
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* Top welcome banner with chat icon and subtitle */}
        <LinearGradient
          colors={['rgba(255, 107, 107, 0.1)', 'rgba(255, 107, 107, 0.0)']}
          style={styles.heroSection}
        >
          <View style={styles.heroIconBg}>
            <Ionicons name="chatbubbles-outline" size={40} color={COLORS.primary} />
          </View>
          <Text style={styles.heroTitle}>How can we help?</Text>
          <Text style={styles.heroSubtitle}>Find answers to our most frequently asked questions below.</Text>
        </LinearGradient>

        <OfficialContacts />
        <WhatsAppButton style={{ marginHorizontal: SIZES.spacingMd, marginBottom: SIZES.spacingMd }} />

        {/* display all FAQ questions in a styled list on the screen */}
        <View style={styles.faqList}>
          {faqs.map((faq, index) => {

            // Check if this question card is currently open
            const isExpanded = expandedIndex === index;
            return (
              <View
                key={index}
                style={[styles.faqCard, isExpanded && styles.faqCardExpanded]}
              >
                {/* user taps an FAQ question,arrow 
                its answer opens or closes. */}
                <TouchableOpacity
                  style={styles.questionRow}
                  onPress={() => toggleExpand(index)}
                  activeOpacity={0.7}
                >
                  {/* Round icon badge for this question */}
                  <View style={[styles.iconContainer, isExpanded && { backgroundColor: COLORS.primary }]}>
                    <Ionicons name={faq.icon} size={20} color={isExpanded ? COLORS.white : COLORS.primary} />
                  </View>
                  <Text style={[styles.questionText, isExpanded && styles.questionTextExpanded]}>
                    {faq.q}
                  </Text>

                  {/* Arrow icon pointing up  down  */}
                  <Ionicons
                    name={isExpanded ? "chevron-up" : "chevron-down"}
                    size={20}
                    color={isExpanded ? COLORS.primary : COLORS.gray}
                  />
                </TouchableOpacity>

                {/* Answer text box shown only when this question card is open */}
                {isExpanded && (
                  <View style={styles.answerContainer}>
                    <View style={styles.answerLine} />
                    <Text style={styles.answerText}>{faq.a}</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

// FAQ screen styles
const styles = StyleSheet.create({
  // Main container and top header bar styles
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: SIZES.spacingMd, paddingVertical: SIZES.spacingSm,
    backgroundColor: COLORS.white,
    ...SHADOWS.light,
    zIndex: 10
  },
  backBtn: { padding: 8 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: COLORS.primaryDark },

  // Scroll view padding and top welcome banner styles
  scrollContent: { paddingBottom: SIZES.spacingXl },

  heroSection: {
    padding: SIZES.spacingXl,
    alignItems: 'center',
    marginBottom: SIZES.spacingMd,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  heroIconBg: {
    width: 80, height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.white,
    justifyContent: 'center', alignItems: 'center',
    marginBottom: SIZES.spacingMd,
    ...SHADOWS.medium
  },
  heroTitle: { fontSize: 26, fontWeight: '900', color: COLORS.primaryDark, marginBottom: 8 },
  heroSubtitle: { fontSize: 15, color: COLORS.gray, textAlign: 'center', paddingHorizontal: 20, lineHeight: 22 },

  // FAQ card, question row, icon badge, and answer box styles
  faqList: {
    paddingHorizontal: SIZES.spacingLg,
  },
  faqCard: {
    marginBottom: SIZES.spacingMd,
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radiusLg,
    ...SHADOWS.light,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.03)',
  },
  faqCardExpanded: {
    borderColor: COLORS.primary,
    ...SHADOWS.medium,
  },
  questionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SIZES.spacingLg
  },
  iconContainer: {
    width: 36, height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 107, 107, 0.1)',
    justifyContent: 'center', alignItems: 'center',
    marginRight: 12
  },
  questionText: { flex: 1, fontSize: 16, fontWeight: '700', color: COLORS.black, paddingRight: SIZES.spacingSm, lineHeight: 22 },
  questionTextExpanded: { color: COLORS.primaryDark },
  answerContainer: {
    paddingHorizontal: SIZES.spacingLg,
    paddingBottom: SIZES.spacingLg,
    paddingTop: 0,
    flexDirection: 'row',
  },
  answerLine: {
    width: 3,
    backgroundColor: COLORS.primary,
    borderRadius: 2,
    marginRight: 16,
    marginLeft: 16,
    opacity: 0.5
  },
  answerText: { flex: 1, fontSize: 15, color: COLORS.gray, lineHeight: 24, fontWeight: '500' },
});
