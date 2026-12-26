// bakery admins can exchange messages, 
// share images and order details, 
// see typing status, 
// track unread messages in real time.

// Imports
import { collection, doc, getDoc, setDoc, addDoc, updateDoc, onSnapshot, query, orderBy, serverTimestamp, increment } from 'firebase/firestore';
import { db } from './config';

// Build unique chat room ID for one customer
export const getChatId = (userId) => {
  return `chat_${userId}`;
};

// Create chat room and welcome message if first time
export const initializeChat = async (userId, userName) => {
  const chatId = getChatId(userId);
  try {
    const chatRef = doc(db, 'chats', chatId);
    const chatSnap = await getDoc(chatRef);

    if (!chatSnap.exists()) {
      // Create chat room document
      await setDoc(chatRef, {
        userId,
        userName,
        createdAt: serverTimestamp(),
        lastMessage: "Welcome 😊 Thank you for your trust. We're here to help you anytime!",
        lastMessageTime: serverTimestamp(),
        adminUnread: 0,
        userUnread: 1, // the welcome message is from the bakery
        isActive: true,
        userTyping: false,
        adminTyping: false
      });

      // Add first welcome message from bakery
      const messagesRef = collection(db, `chats/${chatId}/messages`);
      await addDoc(messagesRef, {
        senderId: 'admin',
        senderName: 'Alizay Baking',
        text: "Welcome 😊 Thank you for your trust. We're here to help you anytime!",
        imageUrl: null,
        messageType: 'text',
        timestamp: serverTimestamp(),
        isRead: false
      });
    }
    return chatId;
  } catch (error) {
    // Return chatId even if offline so live listener still works
    return chatId;
  }
};

// Firestore rejects `undefined`, and older orders do not have every field
const withoutUndefined = (value) => (value === null ? null : JSON.parse(JSON.stringify(value)));

// Details of an order for its card in the chat. Photos are left out to keep the message small.
export const buildOrderInfo = (order) => ({
  orderId: order.id,
  orderNumber: order.orderNumber || '',
  status: order.status || 'placed',
  totalAmount: order.totalAmount || 0,
  deliveryDate: order.deliveryDate || '',
  deliveryTime: order.deliveryTime || '',
  fulfillmentType: order.fulfillmentType || 'delivery',
  paymentMethod: order.paymentMethod || 'cod',
  deliveryAddress: order.deliveryAddress || '',
  deliveryCity: order.deliveryCity || '',
  specialInstructions: order.specialInstructions || '',
  userName: order.userName || '',
  userPhone: order.userPhone || '',
  items: (order.products || []).map(p => ({
    productName: p.productName || 'Item',
    quantity: p.quantity || 1,
    customization: { size: p.customization?.size || '' }
  }))
});

// Save text, image, or order card message and update chat preview
export const sendMessage = async (chatId, senderId, senderName, text, imageUrl = null, orderInfo = null) => {
  try {
    // Save message to chat messages list
    const messagesRef = collection(db, `chats/${chatId}/messages`);
    const messageType = imageUrl ? 'image' : orderInfo ? 'order' : 'text';

    const messageDoc = await addDoc(messagesRef, {
      senderId,
      senderName,
      text,
      imageUrl,
      orderInfo: withoutUndefined(orderInfo),
      messageType,
      timestamp: serverTimestamp(),
      isRead: false
    });

    // Update last message preview and unread count
    const chatRef = doc(db, 'chats', chatId);
    await updateDoc(chatRef, {
      lastMessage: imageUrl ? '📷 Image' : orderInfo ? '📦 Order Details' : text,
      lastMessageTime: serverTimestamp(),
      adminUnread: senderId !== 'admin' ? increment(1) : increment(0),
      userUnread: senderId === 'admin' ? increment(1) : increment(0)
    });

    return messageDoc.id;
  } catch (error) {
    console.error('Error sending message:', error);
    throw new Error('Failed to send message');
  }
};

// Listen live to chat messages in time order
export const subscribeToMessages = (chatId, callback) => {
  try {
    const messagesRef = collection(db, `chats/${chatId}/messages`);
    const q = query(messagesRef, orderBy('timestamp', 'asc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const messages = [];
        snapshot.forEach((doc) => {
          messages.push({ id: doc.id, ...doc.data() });
        });
        callback(messages);
      },
      () => { }
    );

    return unsubscribe;
  } catch (error) {
    return () => { };
  }
};

// Reset unread message count to 0 when chat is opened
export const markMessagesAsRead = async (chatId, userId) => {
  try {
    const chatRef = doc(db, 'chats', chatId);
    if (userId !== 'admin') {
      await updateDoc(chatRef, { userUnread: 0 });
    } else {
      await updateDoc(chatRef, { adminUnread: 0 });
    }
  } catch (error) {
    // Ignore transient offline read-receipt update errors
  }
};

// Convert base64 photo to data URL and send as image message
export const sendImageMessage = async (chatId, senderId, senderName, dataUrl) => {
  try {
    if (!String(dataUrl || '').startsWith('data:image/')) {
      throw new Error('Image data is missing.');
    }

    // Pass the base64 data URL directly into the chat message
    return await sendMessage(chatId, senderId, senderName, '', dataUrl, null);
  } catch (error) {
    console.error('Error sending image message:', error);
    throw new Error(`Failed to send image: ${error.message || 'Unknown error'}`);
  }
};

// Listen live to show when admin is typing
export const subscribeToTypingStatus = (chatId, callback) => {
  try {
    const chatRef = doc(db, 'chats', chatId);
    const unsubscribe = onSnapshot(
      chatRef,
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          callback(data.adminTyping || false);
        }
      },
      () => { }
    );
    return unsubscribe;
  } catch (error) {
    return () => { };
  }
};

// Tell Firestore when customer starts or stops typing
export const setUserTyping = async (chatId, isTyping) => {
  try {
    const chatRef = doc(db, 'chats', chatId);
    await updateDoc(chatRef, { userTyping: isTyping });
  } catch (error) {
    // Ignore transient offline typing indicator errors
  }
};
