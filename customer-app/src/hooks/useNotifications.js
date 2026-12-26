// Hook for push permissions, live notifications
// unread count ,mark as read 
// user has allowed the app to send notifications.

import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getPushPermission,
  registerPushToken,
  subscribeToUserNotifications,
  markNotificationRead,
  markBroadcastsRead,
  setupNotificationHandler
} from '../firebase/notificationService';

// Manage user notifications and read status.
// `handlePush` is for the one screen that is always open (Home): it registers the
// phone and reacts to taps, so that a tap is not handled twice.
export const useNotifications = (navigation, { handlePush = false } = {}) => {
  // Logged-in user and notification states
  const { currentUser, userData, loading } = useAuth();
  const [rawNotifications, setRawNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const uid = !loading && currentUser && currentUser.uid !== 'guest' ? currentUser.uid : null;
  const pushEnabled = userData ? userData.notificationsEnabled !== false : null;
  const readBroadcasts = userData?.readBroadcasts;

  // Save the push token once per account, when the customer has already allowed it.
  // The question itself comes later, with a reason (PushPermissionCard).
  // Depends on plain values, not on `userData`: saving the token changes the
  // profile, and that must not start the registration again.
  useEffect(() => {
    if (!handlePush || !uid || !pushEnabled) return;
    let active = true;
    getPushPermission().then((permission) => {
      if (permission === 'granted' && active) registerPushToken(uid);
    });
    return () => { active = false; };
  }, [handlePush, uid, pushEnabled]);

  // Handle notification taps and open matching screen
  useEffect(() => {
    if (!handlePush || !uid || !navigation) return;
    return setupNotificationHandler(navigation);
  }, [handlePush, uid, navigation]);

  // Listen live to user's notifications
  useEffect(() => {
    if (!uid) {
      setRawNotifications([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    return subscribeToUserNotifications(uid, (notifs) => {
      setRawNotifications(notifs);
      setIsLoading(false);
    });
  }, [uid]);

  // Broadcasts keep their read mark in the customer's profile
  const notifications = useMemo(() => rawNotifications.map(n => (
    n.userId === 'all' ? { ...n, isRead: (readBroadcasts || []).includes(n.id) } : n
  )), [rawNotifications, readBroadcasts]);
  const unreadCount = notifications.filter(n => !n.isRead).length;

  // Mark one notification as read
  const markAsRead = async (id) => {
    const target = notifications.find(n => n.id === id);
    if (!target || target.isRead) return;
    if (target.userId === 'all') await markBroadcastsRead(uid, [id]);
    else await markNotificationRead(id);
  };

  // Mark all unread notifications as read
  const markAllAsRead = async () => {
    const unread = notifications.filter(n => !n.isRead);
    await Promise.all([
      markBroadcastsRead(uid, unread.filter(n => n.userId === 'all').map(n => n.id)),
      ...unread.filter(n => n.userId !== 'all').map(n => markNotificationRead(n.id)),
    ]);
  };

  // Return notifications list, unread count, and helpers
  return {
    notifications,
    unreadCount,
    isLoading,
    markAsRead,
    markAllAsRead
  };
};
