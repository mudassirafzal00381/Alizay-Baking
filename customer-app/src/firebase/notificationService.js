// manages all notifications in the Alizay Baking app.
//  It asks permission to send notifications
// saves the phone's notification ID, 
// creates and displays notifications, 
// counts unread notifications, marks them as seen,
//  and opens the related screen when a customer taps a notification.


// Firebase apps.
import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { collection, doc, addDoc, updateDoc, onSnapshot, setDoc, arrayUnion, query, where, serverTimestamp } from 'firebase/firestore';
import { db } from './config';

// Cached Expo notifications module
let notificationsModule = null;

// Check if app is running inside Expo Go
const checkIsExpoGo = () => {
  try {
    if (typeof isRunningInExpoGo === 'function' && isRunningInExpoGo()) {
      return true;
    }
  } catch (e) { }
  return (
    Constants.executionEnvironment === 'storeClient' ||
    Constants.appOwnership === 'expo'
  );
};

// Safely load expo-notifications on real builds (skip in Expo Go)
const getNotificationsModule = async () => {
  if (notificationsModule) return notificationsModule;

  if (!Device.isDevice || checkIsExpoGo()) {
    return null;
  }

  try {
    notificationsModule = await import('expo-notifications');
  } catch (error) {
    notificationsModule = null;
  }

  return notificationsModule;
};

// Save a new notification alert in Firestore
export const createNotification = async (userId, title, body, type = 'order', orderId = '') => {
  if (!userId || userId === 'guest') return null;
  try {
    const docRef = await addDoc(collection(db, 'notifications'), {
      userId,
      title,
      body,
      type,
      orderId,
      isRead: false,
      createdAt: serverTimestamp()
    });
    return docRef.id;
  } catch (error) {
    console.error('Error creating notification:', error);
    return null;
  }
};

// 'granted', 'ask' (the phone's question can still be shown), 'blocked', or 'none' (not possible here)
export const getPushPermission = async () => {
  try {
    const Notifications = await getNotificationsModule();
    if (!Notifications) return 'none';
    const { status, canAskAgain } = await Notifications.getPermissionsAsync();
    if (status === 'granted') return 'granted';
    return canAskAgain === false ? 'blocked' : 'ask';
  } catch (error) {
    return 'none';
  }
};

// Ask customer for phone push notification permission.
// Only after the customer has been told why: PushPermissionCard and the notification settings.
export const requestNotificationPermission = async () => {
  try {
    if (!Device.isDevice || checkIsExpoGo()) {
      return false;
    }

    const Notifications = await getNotificationsModule();
    if (!Notifications) {
      return false;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    return finalStatus === 'granted';
  } catch (error) {
    return false;
  }
};

// Get phone push token and save it to user's profile
export const registerPushToken = async (userId) => {
  try {
    if (!Device.isDevice || checkIsExpoGo()) {
      return null;
    }

    const Notifications = await getNotificationsModule();
    if (!Notifications) {
      return null;
    }

    // The EAS project ID is written to app.json by `eas init`
    const projectId = Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
    if (!projectId) {
      console.warn('Push notifications are off: run "eas init" so that app.json contains extra.eas.projectId.');
      return null;
    }

    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    const token = tokenData.data;

    // Save token to Firestore user doc
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, {
      pushToken: token,
      tokenUpdatedAt: serverTimestamp()
    });

    return token;
  } catch (error) {
    console.warn('Could not register for push notifications:', error?.message);
    return null;
  }
};

// Clear saved push token when notifications are turned off
export const removePushToken = async (userId) => {
  try {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, {
      pushToken: null,
      tokenUpdatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error('Error removing push token:', error);
  }
};

// Listen live to personal + broadcast ("all") notifications
export const subscribeToUserNotifications = (userId, callback) => {
  try {
    const notificationsRef = collection(db, 'notifications');

    const qUser = query(notificationsRef, where('userId', '==', userId));
    const qAll = query(notificationsRef, where('userId', '==', 'all'));

    let userNotifs = [];
    let allNotifs = [];

    const updateCallback = () => {
      const combined = [...userNotifs, ...allNotifs];

      // Combine both lists and sort newest first
      combined.sort((a, b) => {
        const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
        const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
        return timeB - timeA;
      });

      // Keep latest 50 notifications
      callback(combined.slice(0, 50));
    };

    // Listen to personal notifications
    const unsubUser = onSnapshot(
      qUser,
      (snapshot) => {
        userNotifs = [];
        snapshot.forEach((doc) => userNotifs.push({ id: doc.id, ...doc.data() }));
        updateCallback();
      },
      () => { }
    );

    // Listen to broadcast notifications
    const unsubAll = onSnapshot(
      qAll,
      (snapshot) => {
        allNotifs = [];
        snapshot.forEach((doc) => allNotifs.push({ id: doc.id, ...doc.data() }));
        updateCallback();
      },
      () => { }
    );

    // Stop both listeners on unmount
    return () => {
      unsubUser();
      unsubAll();
    };
  } catch (error) {
    return () => { };
  }
};

// Mark one notification as read in Firestore
export const markNotificationRead = async (notificationId) => {
  try {
    const notifRef = doc(db, 'notifications', notificationId);
    await updateDoc(notifRef, { isRead: true });
  } catch (error) {
    console.error('Error marking notification as read:', error);
  }
};

// Broadcasts are one shared document for every customer, so remember who has
// read them in the customer's own profile instead of on the broadcast
export const markBroadcastsRead = async (userId, notificationIds) => {
  if (!userId || userId === 'guest' || notificationIds.length === 0) return;
  try {
    await setDoc(doc(db, 'users', userId), { readBroadcasts: arrayUnion(...notificationIds) }, { merge: true });
  } catch (error) {
    console.error('Error marking broadcast as read:', error);
  }
};

// Open the screen that belongs to a notification
export const openNotification = (navigation, data) => {
  if (data?.type === 'order' && data.orderId) navigation.navigate('OrderTrackingScreen', { orderId: data.orderId });
  else if (data?.type === 'chat') navigation.navigate('MessageScreen');
  else if (data?.type === 'promo') navigation.navigate('MainTabs', { screen: 'HomeTab' });
};

// Prepare the phone: how alerts look while the app is open, and the Android channels.
// Offers have their own channel, so that they can also be switched off in the phone settings.
export const initNotifications = async () => {
  const Notifications = await getNotificationsModule();
  if (!Notifications) return;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
    });
    if (Platform.OS === 'android') {
      const { AndroidImportance } = Notifications;
      await Notifications.setNotificationChannelAsync('default', { name: 'Orders and chat', importance: AndroidImportance.MAX, vibrationPattern: [0, 250, 250, 250], lightColor: '#db7093' });
      await Notifications.setNotificationChannelAsync('offers', { name: 'Offers and news', importance: AndroidImportance.DEFAULT, lightColor: '#db7093' });
    }
  } catch (error) {
    console.warn('Notifications could not be prepared:', error?.message);
  }
};

// Open matching screen when an alert is tapped, also when the tap has started the app
const opened = new Set();
export const setupNotificationHandler = (navigation) => {
  if (!Device.isDevice || checkIsExpoGo()) {
    return () => { };
  }

  let subscription = null;
  let closed = false;

  getNotificationsModule().then((Notifications) => {
    if (!Notifications || closed) return;

    const open = (response) => {
      const id = response?.notification?.request?.identifier;
      if (!id || opened.has(id)) return; // the same tap can arrive in both ways
      opened.add(id);
      Notifications.clearLastNotificationResponse?.();
      openNotification(navigation, response.notification.request.content.data);
    };
    open(Notifications.getLastNotificationResponse?.());
    subscription = Notifications.addNotificationResponseReceivedListener(open);
  });

  // Remove listener on unmount
  return () => {
    closed = true;
    if (subscription) {
      subscription.remove();
    }
  };
};
