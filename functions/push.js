// Who gets a push message, and what is in it

// Offers are only for customers who said yes to them. Everything about an order or a chat
// is sent until the customer switches it off.
const isOffer = (notification) => !notification.type || notification.type === 'promo';
exports.wantsPush = (user, notification) => !user.isBlocked
  && (isOffer(notification) ? user.offersEnabled === true : user.notificationsEnabled !== false);

// Build the Expo push messages for one notification
exports.buildPushMessages = (notification, tokens) =>
  // a phone shared by two accounts must not get the message twice
  [...new Set(tokens)]
    .filter((token) => typeof token === 'string' && token.startsWith('ExponentPushToken'))
    .map((to) => ({
      to,
      sound: 'default',
      priority: 'high',
      channelId: isOffer(notification) ? 'offers' : 'default', // customer-app/src/firebase/notificationService.js
      title: notification.title,
      body: notification.body,
      data: {
        type: notification.type || 'promo',
        ...(notification.orderId ? { orderId: notification.orderId } : {}),
      },
    }));

// Phones where the app has been removed. Expo answers in the same order as the messages.
exports.goneTokens = (messages, answer) => (Array.isArray(answer?.data) ? answer.data : [])
  .map((ticket, index) => (ticket?.details?.error === 'DeviceNotRegistered' ? messages[index]?.to : null))
  .filter(Boolean);
