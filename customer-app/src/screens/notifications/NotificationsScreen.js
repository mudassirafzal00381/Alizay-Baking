//  Bell icon : status alerts, chat alerts,
//  and promo notifications
// default all 

// Import React, notifications hook, and UI
import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useNotifications } from '../../hooks/useNotifications';
import COLORS from '../../constants/colors';
import { SIZES } from '../../constants/theme';
import GlassCard from '../../components/GlassCard';
import EmptyState from '../../components/EmptyState';
import { needsLogin } from '../../components/LoginPrompt';
import SkeletonLoader from '../../components/SkeletonLoader';
import { formatTimeAgo } from '../../utils/date';


const FILTERS = ['All', 'Orders', 'Promotions', 'Messages'];
function NotificationsScreen() {

  const navigation = useNavigation();
  const { notifications, unreadCount, isLoading, markAsRead, markAllAsRead } = useNotifications(navigation);
  // initially all select 
  const [activeFilter, setActiveFilter] = useState('All');

  // Marks it as read.,corect screen open
  const handleNotificationTap = (item) => {
    markAsRead(item.id);
    if (item.type === 'order' && item.orderId) {
      navigation.navigate('OrderTrackingScreen', { orderId: item.orderId });
    } else if (item.type === 'chat') {
      navigation.navigate('MessageScreen');
    } else if (item.type === 'promo') {
      navigation.navigate('MainTabs', { screen: 'HomeTab' });
    }
  };

  // all click all show .etc 
  const filteredNotifications = notifications.filter(n => {
    // Show every notification when "All" is selected
    if (activeFilter === 'All') return true;
    if (activeFilter === 'Orders') return n.type === 'order';
    if (activeFilter === 'Promotions') return n.type === 'promo';
    if (activeFilter === 'Messages') return n.type === 'chat';
    return true;
  });

  // every icons 
  const getEmojiForType = (type) => {
    switch (type) {
      case 'order': return '📦';
      case 'promo': return '🎁';
      case 'chat': return '💬';
      default: return '⚠️';
    }
  };

  // Build one tappable notification card
  //  with emoji icon, title, message, time, and unread dot
  const renderItem = ({ item }) => (
    <TouchableOpacity activeOpacity={0.8} onPress={() => handleNotificationTap(item)}>
      <GlassCard style={styles.card}>
        {/* Left side: round emoji icon badge */}
        <View style={styles.iconContainer}>
          <Text style={styles.iconText}>{getEmojiForType(item.type)}</Text>
        </View>
        {/* Middle: title (bold when unread), message text, and time ago */}
        <View style={styles.contentContainer}>
          <Text style={[styles.title, !item.isRead && styles.titleUnread]} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.body} numberOfLines={2}>
            {item.body}
          </Text>
          <Text style={styles.time}>{formatTimeAgo(item.createdAt)}</Text>
        </View>
        {/* Right side: blue dot for unread items and arrow icon */}
        <View style={styles.rightContainer}>
          {!item.isRead && <View style={styles.unreadDot} />}
          <Text style={styles.chevron}>›</Text>
        </View>
      </GlassCard>
    </TouchableOpacity>
  );

  // UI
  // TEXT
  // Main Notifications screen layout
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Top header bar with Back button, "Notifications" title, and "Mark all read" button */}
      <View style={styles.header}>
        {/* Go back to previous screen */}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.black} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>

        {/* Show "Mark all read" button only 
        when there are unread notifications */}
        {unreadCount > 0 ? (
          <TouchableOpacity onPress={markAllAsRead}>
            <Text style={styles.markAllText}>Mark all read</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 80 }} />
        )}
      </View>

      {/* Horizontal row of filter tabs
       (All, Orders, Promotions, Messages) */}
      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {/* Show each filter tab button and highlight the active one */}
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

      {/* Show loading placeholders while loading,
       or the notifications list (with empty state if none) */}
      {isLoading ? (
        <View style={{ padding: SIZES.spacingMd }}>
          <SkeletonLoader width="100%" height={80} borderRadius={12} style={{ marginBottom: 12 }} />
          <SkeletonLoader width="100%" height={80} borderRadius={12} style={{ marginBottom: 12 }} />
          <SkeletonLoader width="100%" height={80} borderRadius={12} />
        </View>
      ) : (
        <FlatList
          data={filteredNotifications}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              icon="notifications-outline"
              title="No notifications yet"
              subtitle="We'll notify you about orders and special offers."
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

// CSS
// Notifications screen styles
const styles = StyleSheet.create({
  // Screen layout and top header bar styles
  container: { flex: 1, backgroundColor: COLORS.white },
  header: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: SIZES.spacingMd, paddingVertical: SIZES.spacingSm,
  },
  backBtn: { padding: 8, marginRight: SIZES.spacingSm },
  headerTitle: { fontSize: 28, fontWeight: '900', color: COLORS.black, letterSpacing: -0.5, flexGrow: 1 },
  markAllText: { color: COLORS.primaryDark, fontSize: 13, fontWeight: 'bold' },
  // Horizontal filter tabs (All, Orders, Promotions, Messages) styles
  filterContainer: { paddingVertical: SIZES.spacingSm },
  filterScroll: { paddingHorizontal: SIZES.spacingMd },
  filterPill: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
    backgroundColor: COLORS.lightGray, marginRight: SIZES.spacingSm,
  },
  filterPillActive: { backgroundColor: COLORS.primary },
  filterText: { color: COLORS.gray, fontWeight: '500', fontSize: 14 },
  filterTextActive: { color: COLORS.white, fontWeight: 'bold' },
  // Notification card, emoji badge, text, and unread dot styles
  listContent: { padding: SIZES.spacingMd, paddingBottom: SIZES.spacingXl },
  card: { flexDirection: 'row', padding: SIZES.spacingMd, marginBottom: SIZES.spacingMd, alignItems: 'center' },
  iconContainer: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(135, 206, 235, 0.2)',
    justifyContent: 'center', alignItems: 'center', marginRight: SIZES.spacingMd,
  },
  iconText: { fontSize: 24 },
  contentContainer: { flex: 1, marginRight: SIZES.spacingSm },
  title: { fontSize: 14, color: COLORS.gray, fontWeight: '500', marginBottom: 2 },
  titleUnread: { color: COLORS.black, fontWeight: 'bold' },
  body: { fontSize: 13, color: COLORS.gray, marginBottom: 4, lineHeight: 18 },
  time: { fontSize: 11, color: COLORS.gray, fontWeight: '500' },
  rightContainer: { alignItems: 'flex-end', justifyContent: 'center' },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary, marginBottom: 8 },
  chevron: { fontSize: 20, color: COLORS.gray },
});

export default needsLogin(NotificationsScreen, { icon: 'notifications-outline', title: 'Notifications', text: 'Log in to see news about your orders.' });
