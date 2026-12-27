// Track Order Placed -> Confirmed -> Baking -> Delivered)

// Import React, React Native UI, navigation, Firebase live listeners, and app theme
import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { subscribeToOrder, cancelOrder } from '../../firebase/orderService';
import { CANCELLABLE_STATUSES } from '../../constants/orderConstants';
import { getTimeline, WAITING_STATUS } from '../../utils/timeline';
import COLORS from '../../constants/colors';
import { SIZES, SHADOWS } from '../../constants/theme';
import GlassCard from '../../components/GlassCard';
import Toast from 'react-native-toast-message';
import { getRequestChoices } from '../../utils/customRequest';
import { toLocalDateString } from '../../utils/date';
import { confirmAction } from '../../utils/dialog';
import { orderLabel } from '../../utils/orderNumber';
import { askForRating } from '../../utils/rating';
import { canOrderAgain } from '../../utils/reorder';
import { useOrderAgain } from '../../hooks/useOrderAgain';
import EmptyState from '../../components/EmptyState';
import { AdvanceCard } from '../../components/SafePayment';
import WhatsAppButton from '../../components/WhatsAppButton';
import { needsLogin } from '../../components/LoginPrompt';

// Main Order Tracking screen showing live status updates
function OrderTrackingScreen() {
  // Get navigation tools and passed orderId / isCustomRequest flag
  const navigation = useNavigation();
  const route = useRoute();
  const { orderId, kind } = route.params || {};
  const isCustomRequest = route.params?.isCustomRequest || kind === 'request'; // `kind` comes from a link

  // States for live order data and whether the Order Summary card is expanded
  const [order, setOrder] = useState(null);
  const [isSummaryExpanded, setIsSummaryExpanded] = useState(false);
  const [problem, setProblem] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);
  const previousStatus = useRef(null);
  const { orderAgain, isAdding } = useOrderAgain();

  // Pulsing animation value for the active status dot and progress bar
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Listen live to Firebase so order status updates automatically on screen
  useEffect(() => {
    if (!orderId) {
      setProblem('Order not found');
      return;
    }
    setOrder(null);
    setProblem('');
    previousStatus.current = null;

    let unsubscribe;
    // Listen to customOrders collection for custom cakes, or regular orders collection
    if (isCustomRequest) {
      const docRef = doc(db, 'customOrders', orderId);
      unsubscribe = onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
          setOrder({ ...docSnap.data(), id: docSnap.id, isCustomRequest: true });
        } else {
          setProblem('Custom request not found');
        }
      }, (error) => {
        console.error("Error subscribing to custom request:", error);
        setProblem('Could not load this request. Please try again.');
      });
    } else {
      unsubscribe = subscribeToOrder(orderId, (orderData) => {
        setOrder(orderData);
        // Celebrate only when the delivery happens while the customer is watching
        if (orderData.status === 'delivered' && previousStatus.current && previousStatus.current !== 'delivered') {
          Toast.show({ type: 'success', text1: 'Your order has arrived! 🎉' });
        }
        previousStatus.current = orderData.status;
      }, setProblem);
    }

    // Stop live Firebase listener when leaving this screen
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [orderId, isCustomRequest]);

  // The best moment to ask for a rating is a delivered order. Closing the page first is fine too.
  const isFinished = order?.status === 'delivered' && !isCustomRequest;
  useEffect(() => {
    if (!isFinished) return undefined;
    const timer = setTimeout(askForRating, 3000);
    return () => clearTimeout(timer);
  }, [isFinished]);

  // Loop a smooth fade in/out pulse animation for the current active status
  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.4,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        })
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  // Cancel an order that the bakery has not accepted yet
  const handleCancel = () => {
    confirmAction({
      title: 'Cancel Order',
      message: 'Are you sure you want to cancel this order?',
      confirmLabel: 'Cancel Order',
      onConfirm: async () => {
        setIsCancelling(true);
        try {
          await cancelOrder(orderId);
          Toast.show({ type: 'success', text1: 'Order cancelled' });
        } catch (error) {
          Toast.show({ type: 'error', text1: 'Could not cancel', text2: error.message });
        } finally {
          setIsCancelling(false);
        }
      }
    });
  };

  // The order was deleted or cannot be loaded
  if (problem) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <EmptyState
          title={problem}
          buttonLabel="Go Back"
          onButtonPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('MainTabs'))}
        />
      </SafeAreaView>
    );
  }

  // Show simple loading message while waiting for order data from Firebase
  if (!order) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Text style={styles.loadingText}>Loading order details...</Text>
      </SafeAreaView>
    );
  }

  // Pick timeline steps and check whether order is Delivered, Cancelled, or Rejected
  const timelineSteps = getTimeline(order);
  const currentStatusIndex = Math.max(0, timelineSteps.findIndex(s => s.key === order.status));
  const currentStatusObj = WAITING_STATUS[order.status] || timelineSteps[currentStatusIndex];
  const isDelivered = order.status === 'delivered';
  const isCancelled = order.status === 'cancelled';
  const isRejected = order.status === 'rejected';
  const canCancel = !order.isCustomRequest && CANCELLABLE_STATUSES.includes(order.status || 'placed');
  const whenText = [order.deliveryDate, order.deliveryTime].filter(Boolean).join(' • ') || 'To be confirmed';
  // Bar follows the real step instead of a fixed 60%
  const progress = `${Math.round(((currentStatusIndex + 1) / timelineSteps.length) * 100)}%`;

  // On a cancelled order, money that was given back no longer counts as paid
  const received = (order?.advancePaid || 0) + (['cancelled', 'rejected'].includes(order?.status) ? order.refunded || 0 : 0);

  // Main Order Tracking screen layout
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Top header bar with Back button, "Track Order" title, and short Order ID */}
      <View style={styles.header}>
        {/* Go back to previous screen */}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('MainTabs'))} style={styles.backButton}>
          <Text style={styles.backButtonIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Track Order</Text>
          <Text style={styles.headerSubtitle}>{orderLabel({ ...order, id: orderId })}</Text>
        </View>
        {/* Empty spacer to keep header title centered */}
        <View style={{ width: 40 }} />
      </View>

      {/* Scrollable live order tracking page */}
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* Big current status card showing emoji, status title, pulsing dot, and message */}
        <GlassCard style={styles.statusCard}>
          <Text style={styles.largeEmoji}>{isRejected || isCancelled ? '❌' : currentStatusObj.emoji}</Text>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>
              {isCancelled ? 'Cancelled' : isRejected ? 'Rejected' : currentStatusObj.label}
            </Text>
            {/* Pulsing dot shown while the order is still in progress */}
            {!isDelivered && !isCancelled && !isRejected && (
              <Animated.View style={[styles.pulseDot, { opacity: pulseAnim }]} />
            )}
          </View>
          <Text style={styles.statusDesc}>
            {isCancelled ? 'This order has been cancelled.' : isRejected ? 'This order has been rejected.' : currentStatusObj.description}
          </Text>
        </GlassCard>

        {/* Vertical step-by-step order progress timeline (hidden if cancelled or rejected) */}
        {!isCancelled && !isRejected && (
          <GlassCard style={styles.timelineCard}>
            {timelineSteps.map((step, index) => {
              // Check if this step is completed, active right now, upcoming, or the final step
              const isCompleted = index < currentStatusIndex || isDelivered;
              const isCurrent = index === currentStatusIndex && !isDelivered;
              const isUpcoming = index > currentStatusIndex && !isDelivered;
              const isLast = index === timelineSteps.length - 1;

              return (
                <View key={step.key} style={styles.stepRow}>
                  {/* Left column: step circle (checkmark or pulsing dot) and connecting vertical line */}
                  <View style={styles.indicatorCol}>
                    <View style={[
                      styles.stepCircle,
                      isCompleted && styles.stepCircleCompleted,
                      isCurrent && styles.stepCircleCurrent,
                      isUpcoming && styles.stepCircleUpcoming,
                    ]}>
                      {isCompleted && <Text style={styles.checkIcon}>✓</Text>}
                      {isCurrent && <Animated.View style={[styles.pulseInner, { opacity: pulseAnim }]} />}
                    </View>
                    {!isLast && (
                      <View style={[
                        styles.stepLine,
                        isCompleted ? styles.stepLineCompleted : styles.stepLineUpcoming
                      ]} />
                    )}
                  </View>

                  {/* Right column: step title, description, In Progress label, and timestamp */}
                  <View style={styles.contentCol}>
                    <Text style={[
                      styles.stepLabel,
                      isUpcoming && styles.stepLabelUpcoming
                    ]}>
                      {step.label}
                    </Text>
                    <Text style={styles.stepDesc}>{step.description}</Text>
                    {isCurrent && (
                      <Text style={styles.inProgressText}>In Progress...</Text>
                    )}
                    {isCompleted && index === 0 && order.createdAt && (
                      <Text style={styles.timeText}>
                        {new Date(order.createdAt?.toDate ? order.createdAt.toDate() : order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </Text>
                    )}
                    {isCompleted && index > 0 && index === currentStatusIndex && order.updatedAt && (
                      <Text style={styles.timeText}>
                        {new Date(order.updatedAt?.toDate ? order.updatedAt.toDate() : order.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </Text>
                    )}
                  </View>
                </View>
              );
            })}
          </GlassCard>
        )}

        {/* Expandable Order / Request Summary card (tap View or Hide to open details) */}
        <GlassCard style={styles.summaryCard}>
          {/* Tappable header row to open or close summary details */}
          <TouchableOpacity
            style={styles.summaryHeader}
            onPress={() => setIsSummaryExpanded(!isSummaryExpanded)}
          >
            <Text style={styles.summaryTitle}>{order.isCustomRequest ? 'Request Summary' : 'Order Summary'}</Text>
            <Text style={styles.summaryToggle}>{isSummaryExpanded ? 'Hide' : 'View'}</Text>
          </TouchableOpacity>

          {/* Show Custom Cake specs or regular order bill breakdown when expanded */}
          {isSummaryExpanded && (
            order.isCustomRequest ? (
              <View style={styles.summaryDetails}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryText}>Request ID</Text>
                  <Text style={styles.summaryValue}>{orderLabel({ ...order, id: orderId })}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryText}>Category</Text>
                  <Text style={styles.summaryValue}>{order.category || 'Custom Cake'}</Text>
                </View>
                {getRequestChoices(order).map(choice => (
                  <View key={choice.name} style={styles.summaryRow}>
                    <Text style={styles.summaryText}>{choice.name}</Text>
                    <Text style={[styles.summaryValue, { flexShrink: 1, textAlign: 'right' }]}>{choice.value}</Text>
                  </View>
                ))}
                {order.quotePrice > 0 && (
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryText}>Quotation Price</Text>
                    <Text style={[styles.summaryValue, { fontWeight: 'bold', color: COLORS.primaryDark }]}>PKR {Math.round(order.quotePrice).toLocaleString()}</Text>
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.summaryDetails}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryText}>Order ID</Text>
                  <Text style={styles.summaryValue}>{orderLabel({ ...order, id: orderId })}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryText}>Items Count</Text>
                  <Text style={styles.summaryValue}>{order.products?.length || 0} items</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryText}>Subtotal</Text>
                  <Text style={styles.summaryValue}>PKR {Math.round((order.totalAmount || 0) - (order.deliveryFee || 0)).toLocaleString()}</Text>
                </View>
                {order.fulfillmentType === 'delivery' && (
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryText}>Delivery Charges</Text>
                    <Text style={styles.summaryValue}>PKR {Math.round(order.deliveryFee || 0).toLocaleString()}</Text>
                  </View>
                )}
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryText}>Total Amount</Text>
                  <Text style={[styles.summaryValue, { fontWeight: 'bold', color: COLORS.primaryDark }]}>PKR {Math.round(order.totalAmount || 0).toLocaleString()}</Text>
                </View>
                {received > 0 && (
                  <>
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryText}>Advance Paid</Text>
                      <Text style={styles.summaryValue}>PKR {Math.round(received).toLocaleString()}</Text>
                    </View>
                    {!['cancelled', 'rejected'].includes(order.status) && <View style={styles.summaryRow}>
                      <Text style={styles.summaryText}>Still to Pay</Text>
                      <Text style={styles.summaryValue}>PKR {Math.max(0, Math.round((order.totalAmount || 0) - received)).toLocaleString()}</Text>
                    </View>}
                  </>
                )}
                {order.refunded > 0 && (
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryText}>Given Back to You</Text>
                    <Text style={styles.summaryValue}>PKR {Math.round(order.refunded).toLocaleString()}</Text>
                  </View>
                )}
              </View>
            )
          )}
        </GlassCard>

        <AdvanceCard order={order} />

        {/* Delivery / Pickup info card (or Chat Discussion info for custom cake requests) */}
        {order.isCustomRequest ? (
          <GlassCard style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoIcon}>💬</Text>
              <Text style={styles.infoText}>
                Fulfillment details are currently <Text style={{ fontWeight: 'bold' }}>Under Discussion</Text> in chat.
              </Text>
            </View>
            {order.specialInstructions ? (
              <View style={styles.infoRow}>
                <Text style={styles.infoIcon}>📝</Text>
                <Text style={styles.infoText}>Special Instructions: {order.specialInstructions}</Text>
              </View>
            ) : null}
          </GlassCard>
        ) : (
          <GlassCard style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoIcon}>📦</Text>
              <Text style={styles.infoText}>
                Fulfillment: <Text style={{ fontWeight: 'bold' }}>{order.fulfillmentType === 'pickup' ? 'Bakery Pickup 🏪' : 'Home Delivery 🚚'}</Text>
              </Text>
            </View>
            {order.fulfillmentType !== 'pickup' && (
              <View style={styles.infoRow}>
                <Text style={styles.infoIcon}>📍</Text>
                <Text style={styles.infoText}>{[order.deliveryAddress, order.deliveryArea, order.deliveryCity].filter(Boolean).join(', ') || 'N/A'}{order.landmark ? `\nLandmark: ${order.landmark}` : ''}</Text>
              </View>
            )}
            <View style={styles.infoRow}>
              <Text style={styles.infoIcon}>📅</Text>
              <Text style={styles.infoText}>
                {order.fulfillmentType === 'pickup' ? 'Collection Time' : 'Delivery Time'}: {whenText}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoIcon}>📞</Text>
              <Text style={styles.infoText}>Contact Phone: {order.userPhone || 'N/A'}</Text>
            </View>
          </GlassCard>
        )}

        {/* Progress bar card showing custom request progress or estimated delivery/collection time */}
        {order.isCustomRequest ? !isCancelled && (
          <GlassCard style={styles.estCard}>
            <Text style={styles.estTitle}>⏱️ Request Progress</Text>
            <View style={styles.progressBarBg}>
              <Animated.View style={[styles.progressBarFill, { opacity: pulseAnim, width: progress }]} />
            </View>
            <Text style={styles.estTimeText}>Status: {currentStatusObj.label}</Text>
            <Text style={styles.estDateText}>{order.status === 'confirmed' ? 'Your order has been created' : 'Discussion stage is ongoing'}</Text>
          </GlassCard>
        ) : (
          !isDelivered && !isCancelled && !isRejected && (
            <GlassCard style={styles.estCard}>
              <Text style={styles.estTitle}>{order.fulfillmentType === 'pickup' ? '🏪 Estimated Collection' : '⏱️ Estimated Delivery'}</Text>
              <View style={styles.progressBarBg}>
                <Animated.View style={[styles.progressBarFill, { opacity: pulseAnim, width: progress }]} />
              </View>
              <Text style={styles.estTimeText}>{order.deliveryTime || 'To be confirmed'}</Text>
              <Text style={styles.estDateText}>{order.deliveryDate === toLocalDateString(new Date()) ? 'Today, ' : ''}{order.deliveryDate || ''}</Text>
            </GlassCard>
          )
        )}

        {/* Bottom Help section with button to chat with bakery admin */}
        <View style={styles.helpSection}>
          {canCancel && (
            <TouchableOpacity
              style={{ padding: 12, marginBottom: 12, opacity: isCancelling ? 0.5 : 1 }}
              onPress={handleCancel}
              disabled={isCancelling}
            >
              <Text style={{ color: COLORS.error, fontWeight: 'bold' }}>Cancel Order</Text>
            </TouchableOpacity>
          )}
          {!order.isCustomRequest && !isDelivered && !isCancelled && !isRejected && (
            <Text style={styles.cancelRule}>
              {canCancel ? 'You can cancel here until the bakery confirms your order.' : 'The bakery has confirmed this order, so it can no longer be cancelled here. Please chat with us if something has changed.'}
            </Text>
          )}
          {(isDelivered || isCancelled || isRejected) && canOrderAgain(order) && (
            <TouchableOpacity style={[styles.chatButton, { marginBottom: 20, opacity: isAdding ? 0.5 : 1 }]} onPress={() => orderAgain(order)} disabled={isAdding}>
              <Text style={styles.chatButtonText}>🔁 Order Again</Text>
            </TouchableOpacity>
          )}
          <Text style={styles.helpText}>Need help with your order?</Text>
          <TouchableOpacity
            style={styles.chatButton}
            onPress={() => navigation.navigate('MessageScreen')} // Navigate to Chat screen
          >
            <Text style={styles.chatButtonText}>💬 Chat with Admin</Text>
          </TouchableOpacity>
          <WhatsAppButton message={`Assalam o Alaikum, about ${order.isCustomRequest ? 'my request' : 'my order'} ${orderLabel({ ...order, id: orderId })}: `} style={{ marginTop: 12 }} />
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

// Order Tracking screen styles
const styles = StyleSheet.create({
  // Screen layout, loading state, and top header bar styles
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.white,
  },
  loadingText: {
    color: COLORS.gray,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIZES.spacingMd,
    paddingVertical: SIZES.spacingSm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
  },
  backButton: {
    padding: 8,
  },
  backButtonIcon: {
    fontSize: 24,
    color: COLORS.primaryDark,
  },
  headerTitleContainer: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.black,
  },
  headerSubtitle: {
    fontSize: 12,
    color: COLORS.gray,
  },
  scrollContent: {
    padding: SIZES.spacingLg,
    paddingBottom: 40,
  },
  // Big current status card and pulsing dot styles
  statusCard: {
    alignItems: 'center',
    padding: SIZES.spacingLg,
    marginBottom: SIZES.spacingLg,
  },
  largeEmoji: {
    fontSize: 50,
    marginBottom: SIZES.spacingSm,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  statusLabel: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
  },
  pulseDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.primary,
    marginLeft: SIZES.spacingSm,
  },
  statusDesc: {
    fontSize: 14,
    color: COLORS.gray,
    textAlign: 'center',
  },
  // Vertical timeline step circles, connecting lines, and text styles
  timelineCard: {
    padding: SIZES.spacingLg,
    marginBottom: SIZES.spacingLg,
  },
  stepRow: {
    flexDirection: 'row',
  },
  indicatorCol: {
    alignItems: 'center',
    marginRight: SIZES.spacingMd,
    width: 24,
  },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
    backgroundColor: COLORS.white,
  },
  stepCircleCompleted: {
    backgroundColor: COLORS.primary,
    borderWidth: 0,
  },
  stepCircleCurrent: {
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  stepCircleUpcoming: {
    borderWidth: 2,
    borderColor: COLORS.lightGray,
  },
  checkIcon: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: 'bold',
  },
  pulseInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.primary,
  },
  stepLine: {
    width: 2,
    flex: 1,
    minHeight: 30,
    marginVertical: -2,
    zIndex: 1,
  },
  stepLineCompleted: {
    backgroundColor: COLORS.primary,
  },
  stepLineUpcoming: {
    backgroundColor: COLORS.lightGray,
    borderStyle: 'dashed',
  },
  contentCol: {
    flex: 1,
    paddingBottom: SIZES.spacingLg,
  },
  stepLabel: {
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.black,
    marginBottom: 2,
  },
  stepLabelUpcoming: {
    color: COLORS.gray,
  },
  stepDesc: {
    fontSize: 12,
    color: COLORS.gray,
  },
  inProgressText: {
    fontSize: 12,
    color: COLORS.primaryDark,
    fontStyle: 'italic',
    marginTop: 2,
  },
  timeText: {
    fontSize: 11,
    color: COLORS.gray,
    marginTop: 2,
  },
  // Expandable order/request summary card styles
  summaryCard: {
    padding: SIZES.spacingMd,
    marginBottom: SIZES.spacingLg,
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.black,
  },
  summaryToggle: {
    color: COLORS.primaryDark,
    fontSize: 14,
    fontWeight: 'bold',
  },
  summaryDetails: {
    marginTop: SIZES.spacingMd,
    paddingTop: SIZES.spacingSm,
    borderTopWidth: 1,
    borderTopColor: COLORS.lightGray,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryText: {
    fontSize: 14,
    color: COLORS.gray,
  },
  summaryValue: {
    fontSize: 14,
    color: COLORS.black,
    fontWeight: '500',
  },
  // Delivery / pickup details card styles
  infoCard: {
    padding: SIZES.spacingMd,
    marginBottom: SIZES.spacingLg,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: SIZES.spacingSm,
  },
  infoIcon: {
    fontSize: 18,
    marginRight: SIZES.spacingSm,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.black,
    lineHeight: 20,
  },
  // Estimated delivery time and animated progress bar styles
  estCard: {
    padding: SIZES.spacingLg,
    marginBottom: SIZES.spacingLg,
  },
  estTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.black,
    marginBottom: SIZES.spacingMd,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: COLORS.lightGray,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: SIZES.spacingSm,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
  },
  estTimeText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
    textAlign: 'center',
  },
  estDateText: {
    fontSize: 12,
    color: COLORS.gray,
    textAlign: 'center',
  },
  // Bottom "Need help?" and Chat with Admin button styles
  helpSection: {
    alignItems: 'center',
    marginTop: SIZES.spacingMd,
  },
  helpText: {
    fontSize: 14,
    color: COLORS.gray,
    marginBottom: SIZES.spacingSm,
  },
  cancelRule: { fontSize: 13, color: COLORS.gray, textAlign: 'center', lineHeight: 19, marginBottom: 20 },
  chatButton: {
    paddingHorizontal: SIZES.spacingXl,
    paddingVertical: 12,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  chatButtonText: {
    color: COLORS.primaryDark,
    fontWeight: 'bold',
    fontSize: 14,
  }
});

export default needsLogin(OrderTrackingScreen, { icon: 'cube-outline', title: 'Track your order', text: 'Log in to the account that you ordered with.' });
