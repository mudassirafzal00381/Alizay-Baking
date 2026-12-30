// after click Place Order
// Order confirmed Screen :order details ,your item,
// delivery adress ,no refund warning 
// track ,chat ,back


import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Animated, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useCart } from '../../context/CartContext';
import { PAYMENT_METHODS } from '../../constants/orderConstants';
import COLORS from '../../constants/colors';
import { SIZES, SHADOWS } from '../../constants/theme';
import GlassCard from '../../components/GlassCard';
import { getItemTotal, isCake } from '../../utils/pricing';
import { linePerUnit } from '../../utils/units';
import PushPermissionCard from '../../components/PushPermissionCard';
import { AdvanceCard } from '../../components/SafePayment';
import { orderLabel } from '../../utils/orderNumber';


export default function OrderConfirmationScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { orderId, orderData } = route.params || {};
  const { clearCart } = useCart();

  // Animation value for the logo bounce effect
  const scaleAnim = useRef(new Animated.Value(0)).current;

  // Same-day orders still need the bakery's approval, and new orders wait for confirmation
  const needsApproval = orderData?.status === 'waiting_for_approval';

  useEffect(() => {
    // Empty the customer's shopping cart now that order is placed
    if (orderId) clearCart();

    // Checkout is already gone from the history, so a back press has nowhere to go:
    // send it to Home. Other actions (opening a screen, logging out) are allowed.
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      if (!['GO_BACK', 'POP'].includes(e.data?.action?.type)) return;
      e.preventDefault();
      handleBackToHome();
    });

    // Play a quick zoom-in and bounce animation on the bakery logo
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 1.2,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1.0,
        friction: 4,
        useNativeDriver: true,
      })
    ]).start();

    return unsubscribe;
  }, []);

  // Turn payment key into a readable name (defaults to Cash on Delivery)
  const getPaymentLabel = (key) => {
    const method = PAYMENT_METHODS.find(m => m.key === key) || PAYMENT_METHODS[0];
    return orderData.fulfillmentType === 'pickup' ? method.pickupLabel : method.label;
  };

  // Go back to the Home screen and reset navigation history
  const handleBackToHome = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs' }], // Assuming 'Home' is the BottomTabNavigator or main screen
    });
  };

  // Show fallback error screen if order details were not passed
  if (!orderData) {
    return (
      <SafeAreaView style={styles.container}>
        <Text>Error loading order confirmation.</Text>
        <TouchableOpacity onPress={handleBackToHome}>
          <Text style={styles.linkText}>Return to Home</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // Main Order Confirmation screen layout
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Scrollable confirmation page content */}
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* Top celebration logo animation and "Order Confirmed!" heading */}
        <View style={styles.animationArea}>
          <Animated.Image
            source={require('../../../assets/logo.png')}
            style={[styles.cakeImage, { transform: [{ scale: scaleAnim }] }]}
            resizeMode="contain"
          />
          <Text style={styles.successTitle}>{needsApproval ? 'Order Sent! ⏳' : 'Order Placed! 🎉'}</Text>
          <Text style={styles.successSubtext}>{needsApproval
              ? 'Same-day orders need our approval. We will confirm it shortly.'
              : 'Thank you! We will confirm your order shortly.'}</Text>
          <View style={styles.thinDivider} />
        </View>

        {/* Card showing Order ID, date, delivery/pickup type, time, payment, item count, and total */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>Order Details</Text>

          {/* Short Order ID number */}
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Order ID</Text>
            <Text style={styles.orderIdText}>{orderLabel({ ...orderData, id: orderId })}</Text>
          </View>

          {/* Date order was placed */}
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Date</Text>
            <Text style={styles.rowValue}>{new Date().toLocaleDateString()}</Text>
          </View>

          {/* Home Delivery or Bakery Pickup label */}
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Fulfillment</Text>
            <Text style={styles.rowValue}>{orderData.fulfillmentType === 'pickup' ? 'Bakery Pickup' : 'Home Delivery'}</Text>
          </View>

          {/* Selected delivery or pickup date and time */}
          <View style={styles.row}>
            <Text style={styles.rowLabel}>{orderData.fulfillmentType === 'pickup' ? 'Pickup Time' : 'Delivery Time'}</Text>
            <Text style={styles.rowValue}>{orderData.deliveryDate} • {orderData.deliveryTime}</Text>
          </View>

          {/* Payment method (Cash on Delivery) */}
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Payment</Text>
            <Text style={styles.rowValue}>{getPaymentLabel(orderData.paymentMethod)}</Text>
          </View>

          {/* Number of items ordered */}
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Items</Text>
            <Text style={styles.rowValue}>{orderData.products.length} item(s)</Text>
          </View>

          <View style={styles.thickDivider} />

          {/* Final total bill amount */}
          <View style={styles.row}>
            <Text style={styles.totalLabel}>Total Amount</Text>
            <Text style={styles.totalValue}>PKR {Math.round(orderData.totalAmount).toLocaleString()}</Text>
          </View>
        </GlassCard>

        <AdvanceCard order={orderData} />

        {/* Card listing every ordered item with weight/unit price and total */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>Your Items</Text>
          {orderData.products.map((item, index) => {
            // Price with weight/size, discount, and quantity
            const rowTotal = getItemTotal(item);
            const isCakeItem = item.isCake !== undefined ? item.isCake : isCake(item.productName);

            return (
              <View key={index} style={styles.itemRow}>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName}>{item.quantity}x {item.productName}</Text>
                  <Text style={styles.itemDetail}>
                    {isCakeItem
                      ? `Weight: ${item.customization?.size || '1lb'} (PKR ${item.productPrice?.toLocaleString()} per lb)`
                      : `Unit Price: PKR ${item.productPrice?.toLocaleString()} ${linePerUnit(item)}`.trim()
                    }
                  </Text>
                </View>
                <Text style={styles.itemPrice}>
                  PKR {rowTotal.toLocaleString()}
                </Text>
              </View>
            );
          })}
        </GlassCard>

        {/* Card showing Delivery Address or Bakery Pickup note and contact phone */}
        <GlassCard style={styles.card}>
          <View style={styles.addressRow}>
            <View style={styles.addressInfo}>
              <Text style={styles.cardTitle}>{orderData.fulfillmentType === 'pickup' ? 'Bakery Pickup' : 'Delivery Address'}</Text>
              {/* Show street and city for delivery, or pickup note for bakery pickup */}
              {orderData.fulfillmentType !== 'pickup' ? (
                <>
                  <Text style={styles.addressText}>{orderData.deliveryAddress}</Text>
                  <Text style={styles.addressCity}>{orderData.deliveryCity}</Text>
                </>
              ) : (
                <Text style={styles.addressText}>Please collect your order at our bakery address.</Text>
              )}
              <Text style={styles.addressPhone}>Contact Phone: {orderData.userPhone}</Text>
            </View>
          </View>
        </GlassCard>

        {/* Red warning box reminding customer about the No Return Policy */}
        <View style={styles.noticeCard}>
          <Text style={styles.noticeTitle}>⚠️ No Return Policy</Text>
          <Text style={styles.noticeText}>
            All orders are final after confirmation. If you have concerns, contact us via chat.
          </Text>
        </View>

        <PushPermissionCard text="We can send you a message on this phone when your order is confirmed, on its way and delivered." />

        {/* Bottom action buttons: Track Order, Chat with Admin, and Back to Home */}
        {/* Button to open live Order Tracking screen for this order */}
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => {
            navigation.navigate('OrderTrackingScreen', { orderId });
          }}
        >
          <Text style={styles.primaryButtonText}>TRACK MY ORDER</Text>
        </TouchableOpacity>

        {/* Button to open live Chat screen with bakery admin */}
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => {
            navigation.navigate('MessageScreen');
          }}
        >
          <Text style={styles.secondaryButtonText}>CHAT WITH ADMIN</Text>
        </TouchableOpacity>

        {/* Link button to go back to the Home screen */}
        <TouchableOpacity style={styles.linkButton} onPress={handleBackToHome}>
          <Text style={[styles.linkText, { fontWeight: 'bold' }]}>BACK TO HOME</Text>
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
}

// Order Confirmation screen styles
const styles = StyleSheet.create({
  // Screen layout and top logo animation styles
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  scrollContent: {
    padding: SIZES.spacingLg,
    paddingBottom: 40,
  },
  animationArea: {
    alignItems: 'center',
    marginTop: SIZES.spacingLg,
    marginBottom: SIZES.spacingLg,
  },
  cakeImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
    marginBottom: SIZES.spacingMd,
  },
  successTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.black,
    marginBottom: 4,
  },
  successSubtext: {
    fontSize: 18,
    color: COLORS.gray,
    marginBottom: SIZES.spacingLg,
  },
  thinDivider: {
    height: 1,
    backgroundColor: COLORS.primary,
    width: '60%',
    opacity: 0.3,
  },
  // Order details and bill total card styles
  card: {
    padding: SIZES.spacingLg,
    marginBottom: SIZES.spacingMd,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.black,
    marginBottom: SIZES.spacingMd,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SIZES.spacingSm,
  },
  rowLabel: {
    color: COLORS.gray,
    fontSize: 14,
  },
  rowValue: {
    color: COLORS.black,
    fontSize: 14,
    fontWeight: '500',
  },
  orderIdText: {
    color: COLORS.primaryDark,
    fontSize: 14,
    fontWeight: 'bold',
  },
  thickDivider: {
    height: 2,
    backgroundColor: COLORS.lightGray,
    marginVertical: SIZES.spacingMd,
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.black,
  },
  totalValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
  },
  // Ordered items list row styles
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SIZES.spacingMd,
  },
  itemInfo: {
    flex: 1,
    paddingRight: SIZES.spacingMd,
  },
  itemName: {
    fontSize: 14,
    color: COLORS.black,
    fontWeight: '500',
    marginBottom: 4,
  },
  itemDetail: {
    fontSize: 12,
    color: COLORS.gray,
  },
  itemPrice: {
    fontSize: 14,
    color: COLORS.black,
    fontWeight: 'bold',
  },
  // Delivery address and pickup info styles
  addressRow: {
    flexDirection: 'row',
  },
  addressIcon: {
    fontSize: 24,
    marginRight: SIZES.spacingMd,
  },
  addressInfo: {
    flex: 1,
  },
  addressText: {
    fontSize: 14,
    color: COLORS.black,
    marginBottom: 4,
  },
  addressCity: {
    fontSize: 14,
    color: COLORS.black,
    marginBottom: 4,
  },
  addressPhone: {
    fontSize: 14,
    color: COLORS.gray,
  },
  // Red No Return Policy notice box styles
  noticeCard: {
    backgroundColor: 'rgba(255, 59, 48, 0.05)',
    borderWidth: 1,
    borderColor: COLORS.error,
    borderRadius: SIZES.radiusMd,
    padding: SIZES.spacingMd,
    marginBottom: SIZES.spacingXl,
  },
  noticeTitle: {
    color: COLORS.error,
    fontWeight: 'bold',
    fontSize: 14,
    marginBottom: 4,
  },
  noticeText: {
    color: COLORS.error,
    fontSize: 12,
    lineHeight: 18,
  },
  // Track Order, Chat with Admin, and Back to Home button styles
  primaryButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: SIZES.radiusLg,
    alignItems: 'center',
    marginBottom: SIZES.spacingMd,
    ...SHADOWS.light,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontWeight: 'bold',
    fontSize: 16,
  },
  secondaryButton: {
    backgroundColor: COLORS.white,
    paddingVertical: 16,
    borderRadius: SIZES.radiusLg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.primary,
    marginBottom: SIZES.spacingLg,
  },
  secondaryButtonText: {
    color: COLORS.primaryDark,
    fontWeight: 'bold',
    fontSize: 16,
  },
  linkButton: {
    alignItems: 'center',
    paddingVertical: SIZES.spacingSm,
  },
  linkText: {
    color: COLORS.gray,
    fontSize: 15,
    fontWeight: '500',
  }
});
