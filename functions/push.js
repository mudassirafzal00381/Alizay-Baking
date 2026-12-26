// Build the Expo push messages for one notification
exports.buildPushMessages = (notification, tokens) =>
  // a phone shared by two accounts must not get the message twice
  [...new Set(tokens)]
    .filter((token) => typeof token === 'string' && token.startsWith('ExponentPushToken'))
    .map((to) => ({
      to,
      sound: 'default',
      priority: 'high',
      title: notification.title,
      body: notification.body,
      data: {
        type: notification.type || 'promo',
        ...(notification.orderId ? { orderId: notification.orderId } : {}),
      },
    }));
