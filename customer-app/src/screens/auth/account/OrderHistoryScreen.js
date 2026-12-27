// Orders history , order details, all active delivered,back
// track order button
// no data message 

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ScrollView, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../../context/AuthContext';
import { subscribeToUserOrders } from '../../../firebase/orderService';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../../../firebase/config';
import COLORS from '../../../constants/colors';
import { SIZES } from '../../../constants/theme';
import GlassCard from '../../../components/GlassCard';
import EmptyState from '../../../components/EmptyState';
import { OrderCardSkeleton } from '../../../components/SkeletonLoader';
import { Ionicons } from '@expo/vector-icons';
import { ACTIVE_STATUSES, formatStatus } from '../../../constants/orderConstants';
import { getItemTotal } from '../../../utils/pricing';
import { orderLabel } from '../../../utils/orderNumber';
import { getRequestChoices, summarizeRequest } from '../../../utils/customRequest';
import { useOrderAgain } from '../../../hooks/useOrderAgain';
import { canOrderAgain } from '../../../utils/reorder';
import { needsLogin } from '../../../components/LoginPrompt';

// Filter tabs and active statuses
const FILTERS = ['All', 'Active', 'Delivered', 'Cancelled'];

function OrderHistoryScreen() {

  // Navigation and auth hooks
  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const { orderAgain, isAdding } = useOrderAgain();

  // Orders list and filter states
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [activeFilter, setActiveFilter] = useState('All');

  // Details modal states
  const [detailsModalVisible, setDetailsModalVisible] = useState(false);
  const [detailsOrder, setDetailsOrder] = useState(null);

  // Subscribe to standard and custom orders
  useEffect(() => {
    if (!currentUser || currentUser.uid === 'guest') {
      setIsLoading(false);
      return;
    }
    // Creates an empty list to store orders.
    setIsLoading(true);
    setLoadFailed(false);
    const handleProblem = () => { setLoadFailed(true); setIsLoading(false); };
    let ordersList = [];
    let customList = [];

    // Merge and sort all orders
    // order ,custom order ,combine one list
    const handleUpdate = () => {
      const merged = [
        ...ordersList,
        // A converted request is already listed as the order made from it
        ...customList.filter(c => !c.convertedOrderId)
      ];
      // compare order date ,new first ,old later
      merged.sort((a, b) => {
        const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : a.createdAt ? new Date(a.createdAt) : new Date(0);
        const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : b.createdAt ? new Date(b.createdAt) : new Date(0);
        return dateB - dateA;
      });
      setOrders(merged);
      setIsLoading(false);
    };

    // Gets regular orders from Firebase, marks them, and updates the order list.
    const unsubOrders = subscribeToUserOrders(currentUser.uid, (data) => {
      ordersList = data.map(o => ({ ...o, isStandardOrder: true }));
      handleUpdate();
    }, handleProblem);

    // get custom order ,update list ,stop listen user change screen move 
    const customOrdersQuery = query(
      collection(db, 'customOrders'),
      where('userId', '==', currentUser.uid)
    );
    const unsubCustom = onSnapshot(customOrdersQuery, (snapshot) => {
      customList = snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id,
        isCustomRequest: true
      }));
      handleUpdate();
    }, (error) => {
      console.error("Error listening to custom orders:", error);
      handleProblem();
    });

    return () => {
      unsubOrders();
      unsubCustom();
    };
  }, [currentUser]);

  // Filter orders in all active deliver cancel
  const filteredOrders = orders.filter(o => {
    if (activeFilter === 'All') return true;
    if (activeFilter === 'Active') {
      if (o.isCustomRequest) return ['pending_review', 'under_discussion', 'quote_sent', 'confirmed'].includes(o.status || 'pending_review');
      return ACTIVE_STATUSES.includes(o.status || 'placed');
    }
    if (activeFilter === 'Delivered') {
      if (o.isCustomRequest) return false;
      return o.status === 'delivered';
    }
    if (activeFilter === 'Cancelled') {
      return o.status === 'cancelled' || o.status === 'rejected';
    }
    return true;
  });

  // Get badge color for status
  // diff colour 
  const getStatusColor = (status) => {
    if (status === 'delivered') return COLORS.primary;
    if (status === 'cancelled' || status === 'rejected') return COLORS.error;
    if (status === 'confirmed') return COLORS.primaryDark;
    return '#B45309';
  };

  // Render each order card item
  const renderItem = ({ item }) => {
    // Render custom cake request card
    if (item.isCustomRequest) {
      const getCustomStatusLabel = (status) => {
        if (status === 'pending_review') return 'REQUEST SUBMITTED';
        if (status === 'under_discussion') return 'UNDER DISCUSSION';
        if (status === 'quote_sent') return 'QUOTATION SENT';
        return formatStatus(status || 'pending_review');
      };

      const getCustomStatusColor = (status) => {
        if (status === 'quote_sent') return COLORS.primary;
        if (status === 'under_discussion') return '#B45309';
        return COLORS.gray;
      };

      const requestDate = item.createdAt ? (item.createdAt.toDate ? item.createdAt.toDate().toLocaleDateString() : new Date(item.createdAt).toLocaleDateString()) : 'N/A';


      return (
        <GlassCard style={styles.card}>
          <View style={styles.topRow}>
            <Text style={styles.orderId}>Request {orderLabel(item)}</Text>
            <Text style={styles.date}>{requestDate}</Text>
          </View>
          <Text style={styles.itemsSummary}>{summarizeRequest(item)}</Text>
          <View style={styles.statusRow}>
            <View style={[styles.statusBadge, { backgroundColor: getCustomStatusColor(item.status) }]}>
              <Text style={styles.statusBadgeText}>{getCustomStatusLabel(item.status)}</Text>
            </View>
            {item.quotePrice > 0 ? (
              <Text style={styles.totalPrice}>Quote: PKR {Math.round(item.quotePrice).toLocaleString()}</Text>
            ) : (
              <Text style={[styles.totalPrice, { color: COLORS.gray, fontSize: 13, fontWeight: '500' }]}>Awaiting Quote</Text>
            )}
          </View>

          {/* BUTTONS */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.secondaryBtn, { marginRight: 8 }]}
              onPress={() => { setDetailsOrder(item); setDetailsModalVisible(true); }}
            >
              <Text style={styles.secondaryBtnText}>Detail</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => navigation.navigate('MessageScreen')}
            >
              <Text style={styles.secondaryBtnText}>Chat with Admin</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryBtn, { marginLeft: 8 }]}
              onPress={() => navigation.navigate('OrderTrackingScreen', { orderId: item.id, isCustomRequest: true })}
            >
              <Text style={styles.primaryBtnText}>Track Request</Text>
            </TouchableOpacity>
          </View>
        </GlassCard>
      );
    }

    //f ..Render standard bakery order card
    const isActive = ACTIVE_STATUSES.includes(item.status || 'placed');
    const itemsSummary = item.products ? item.products.map(p => `${p.productName} x${p.quantity}`).join(', ') : '';
    // ..displays an order card with order ID,
    //  date, products, and delivery type.
    return (
      <GlassCard style={styles.card}>
        <View style={styles.topRow}>
          <Text style={styles.orderId}>{orderLabel(item)}</Text>
          <Text style={styles.date}>{item.deliveryDate}</Text>
        </View>
        <Text style={styles.itemsSummary} numberOfLines={1}>{itemsSummary}</Text>
        <Text style={{ fontSize: 12, color: COLORS.primaryDark, fontWeight: '600', marginBottom: 8 }}>
          {item.fulfillmentType === 'pickup' ? 'Bakery Pickup' : 'Home Delivery'}
        </Text>

        {/* displays the order status and total price. */}
        <View style={styles.statusRow}>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
            <Text style={styles.statusBadgeText}>{formatStatus(item.status)}</Text>
          </View>
          <Text style={styles.totalPrice}>PKR {Math.round(item.totalAmount || 0).toLocaleString()}</Text>
        </View>

        {/* detail button popup */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={[styles.secondaryBtn, { marginRight: 8 }]}
            onPress={() => { setDetailsOrder(item); setDetailsModalVisible(true); }}
          >
            <Text style={styles.secondaryBtnText}>Detail</Text>
          </TouchableOpacity>

          {/* tracking button work */}
          {isActive && (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => navigation.navigate('OrderTrackingScreen', { orderId: item.id })}
            >
              <Text style={styles.primaryBtnText}>Track Order</Text>
            </TouchableOpacity>
          )}
          {!isActive && canOrderAgain(item) && (
            <TouchableOpacity style={[styles.primaryBtn, isAdding && { opacity: 0.5 }]} onPress={() => orderAgain(item)} disabled={isAdding}>
              <Text style={styles.primaryBtnText}>Order Again</Text>
            </TouchableOpacity>
          )}
        </View>
      </GlassCard>
    );
  };


  // UI
  // TEXT
  // back
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Top header with back button */}
      <View style={styles.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Orders</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* display horizontal filter buttons ,all ,active..*/}
      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {FILTERS.map(filter => (
            <TouchableOpacity
              key={filter}
              style={[styles.filterPill, activeFilter === filter && styles.filterPillActive]}
              onPress={() => setActiveFilter(filter)}
            >
              <Text style={[styles.filterText, activeFilter === filter && styles.filterTextActive]}>
                {filter}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/*.. loading cards unti actual */}
      {/* ..no data message  */}
      {isLoading ? (
        <View style={styles.listContent}>
          <OrderCardSkeleton />
          <OrderCardSkeleton />
          <OrderCardSkeleton />
        </View>
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              image={
                activeFilter === 'Cancelled' ? require('../../../../assets/categories/tasty_brownie.png') :
                  activeFilter === 'Delivered' ? require('../../../../assets/categories/custom_cake.png') :
                    activeFilter === 'Active' ? require('../../../../assets/categories/baby_cake.png') :
                      require('../../../../assets/categories/vanilla_cake.png')
              }
              title={
                loadFailed ? "Could not load your orders" : activeFilter === 'Cancelled' ? "All Clear!" :
                  activeFilter === 'All' ? "No orders yet" :
                    `No ${activeFilter.toLowerCase()} orders`
              }
              subtitle={
                loadFailed ? "Please check your internet connection and open this page again." : activeFilter === 'Cancelled' ? "Great news! You don't have any cancelled orders." :
                  activeFilter === 'Delivered' ? "You don't have any delivered orders yet." :
                    activeFilter === 'Active' ? "You have no active orders right now." :
                      "Start exploring our menu to place your first order!"
              }
              buttonLabel="Browse Menu"
              onButtonPress={() => navigation.navigate('ProductList', { title: 'All Products' })}
            />
          }
        />
      )}

      {/* order details popup open  */}
      <Modal visible={detailsModalVisible} transparent animationType="slide" onRequestClose={() => setDetailsModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '80%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Order Details</Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" onPress={() => setDetailsModalVisible(false)}>
                <Ionicons name="close" size={24} color={COLORS.gray} />
              </TouchableOpacity>
            </View>

            {detailsOrder && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={{ fontWeight: 'bold', fontSize: 16, marginBottom: 8 }}>Order ID: {orderLabel(detailsOrder)}</Text>
                <Text style={{ color: COLORS.gray, marginBottom: 16 }}>Status: {formatStatus(detailsOrder.status)}</Text>

                <Text style={{ fontWeight: 'bold', fontSize: 16, marginBottom: 8 }}>Items:</Text>
                {detailsOrder.isCustomRequest ? (
                  <View style={{ marginBottom: 16 }}>
                    <Text style={{ color: COLORS.primaryDark }}>{detailsOrder.category || 'Custom Cake'}</Text>
                    {getRequestChoices(detailsOrder).map(choice => (
                      <Text key={choice.name} style={{ color: COLORS.gray, fontSize: 13 }}>{choice.name}: {choice.value}</Text>
                    ))}
                  </View>
                ) : (
                  detailsOrder.products?.map((p, index) => (
                    <View key={index} style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                      <Text style={{ flex: 1, color: COLORS.primaryDark }}>{p.productName}{p.isCake && p.weight ? ` (${p.weight})` : ''} (x{p.quantity})</Text>
                      <Text style={{ color: COLORS.primaryDark, fontWeight: 'bold' }}>PKR {getItemTotal(p).toLocaleString()}</Text>
                    </View>
                  ))
                )}

                <View style={{ height: 1, backgroundColor: COLORS.lightGray, marginVertical: 16 }} />

                <Text style={{ fontWeight: 'bold', fontSize: 16, marginBottom: 8 }}>Delivery Information:</Text>
                {!detailsOrder.isCustomRequest && (
                  <Text style={{ color: COLORS.gray, marginBottom: 4 }}>Type: {detailsOrder.fulfillmentType === 'pickup' ? 'Bakery Pickup' : 'Home Delivery'}</Text>
                )}
                {detailsOrder.deliveryAddress ? (
                  <Text style={{ color: COLORS.gray, marginBottom: 4 }}>Address: {detailsOrder.deliveryAddress}</Text>
                ) : null}
                <Text style={{ color: COLORS.gray, marginBottom: 4 }}>Time: {[String(detailsOrder.deliveryDate || '').split('T')[0], detailsOrder.deliveryTime].filter(Boolean).join(' ') || 'To be confirmed'}</Text>

                {detailsOrder.specialInstructions ? (
                  <Text style={{ color: COLORS.gray, marginTop: 8, fontStyle: 'italic' }}>Note: "{detailsOrder.specialInstructions}"</Text>
                ) : null}

                <View style={{ height: 1, backgroundColor: COLORS.lightGray, marginVertical: 16 }} />

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 }}>
                  <Text style={{ fontWeight: 'bold', fontSize: 18 }}>Total Amount:</Text>
                  <Text style={{ fontWeight: 'bold', fontSize: 18, color: COLORS.primaryDark }}>PKR {Math.round(detailsOrder.totalAmount || detailsOrder.quotePrice || 0).toLocaleString()}</Text>
                </View>

              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

// CSS
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: SIZES.spacingMd, paddingVertical: SIZES.spacingSm,
  },
  backBtn: { padding: 8 },
  backIcon: { fontSize: 24, color: COLORS.primaryDark },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.primaryDark },
  filterContainer: { paddingVertical: SIZES.spacingSm, borderBottomWidth: 1, borderBottomColor: COLORS.lightGray },
  filterScroll: { paddingHorizontal: SIZES.spacingMd },
  filterPill: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
    backgroundColor: COLORS.lightGray, marginRight: SIZES.spacingSm,
  },
  filterPillActive: { backgroundColor: COLORS.primary },
  filterText: { color: COLORS.gray, fontWeight: '500', fontSize: 14 },
  filterTextActive: { color: COLORS.white, fontWeight: 'bold' },
  listContent: { padding: SIZES.spacingMd, paddingBottom: SIZES.spacingXl },
  card: { padding: SIZES.spacingLg, marginBottom: SIZES.spacingMd },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  orderId: { fontSize: 15, fontWeight: 'bold', color: COLORS.primaryDark },
  date: { fontSize: 12, color: COLORS.gray },
  itemsSummary: { fontSize: 13, color: COLORS.gray, marginBottom: 12 },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusBadgeText: { color: COLORS.white, fontSize: 11, fontWeight: 'bold' },
  totalPrice: { fontSize: 16, fontWeight: 'bold', color: COLORS.primaryDark },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, justifyContent: 'flex-end' },
  primaryBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16 },
  primaryBtnText: { color: COLORS.white, fontWeight: 'bold', fontSize: 13 },
  secondaryBtn: { backgroundColor: 'transparent', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: COLORS.primary },
  secondaryBtnText: { color: COLORS.primaryDark, fontWeight: 'bold', fontSize: 13 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: COLORS.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SIZES.spacingLg },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SIZES.spacingLg },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.primaryDark },
  modalClose: { fontSize: 20, color: COLORS.gray, padding: 4 },
});

export default needsLogin(OrderHistoryScreen, { icon: 'cube-outline', title: 'My Orders', text: 'Log in to see your orders.' });
