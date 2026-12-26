import { addDoc, collection, doc, increment, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';

export const chatIdFor = (userId) => `chat_${userId}`;

// Send a message from the bakery and update the conversation list.
// `merge` creates the conversation when the customer has never opened the chat.
export const sendBakeryMessage = async (userId, text, { preview = text, userName } = {}) => {
  const chatId = chatIdFor(userId);
  await addDoc(collection(db, 'chats', chatId, 'messages'), {
    senderId: 'admin',
    senderName: 'Alizay Baking',
    text,
    imageUrl: null,
    messageType: 'text',
    timestamp: serverTimestamp(),
    isRead: false
  });
  await setDoc(doc(db, 'chats', chatId), {
    userId,
    ...(userName ? { userName } : {}),
    lastMessage: preview,
    lastMessageTime: serverTimestamp(),
    userUnread: increment(1),
    adminTyping: false
  }, { merge: true });
};

export const notifyCustomer = (userId, notification) =>
  addDoc(collection(db, 'notifications'), {
    ...notification,
    userId,
    createdAt: serverTimestamp(),
    isRead: false
  });
