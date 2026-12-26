import { addDoc, collection, doc, getDocs, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../firebase/config';
import { toDate } from '../utils/format';
import { isCustomer } from '../utils/metrics';

export const AUDIENCES = ['All Users', 'Active in last 30 days', 'Has orders > 5'];
const BATCH_SIZE = 400; // Firestore allows 500 changes at a time

// "Active" means: placed an order in the last 30 days
export const getRecipients = (audience, users, orders, now = new Date()) => {
  const monthAgo = now.getTime() - 30 * 24 * 60 * 60 * 1000;
  return users.filter(user => {
    if (!isCustomer(user) || user.isBlocked) return false;
    const own = orders.filter(order => order.userId === user.id);
    if (audience === 'Has orders > 5') return own.length > 5;
    return own.some(order => (toDate(order.createdAt)?.getTime() || 0) >= monthAgo);
  });
};

// Everyone gets one shared notification. A smaller audience gets one each, because
// the customer app shows shared notifications to all customers.
// Returns the number of customers, or null when it was sent to everyone.
export const sendBroadcast = async ({ title, body, audience }) => {
  if (!AUDIENCES.includes(audience)) throw new Error('Unknown audience');
  const notification = {
    title: title.trim(),
    body: body.trim(),
    audience,
    type: 'promo',
    createdAt: serverTimestamp(),
    sent: false // the cloud function sends the push message and sets this to true
  };
  if (audience === 'All Users') {
    await addDoc(collection(db, 'notifications'), { ...notification, userId: 'all' });
    return null;
  }

  const [users, orders] = await Promise.all(['users', 'orders'].map(async (name) =>
    (await getDocs(collection(db, name))).docs.map(item => ({ id: item.id, ...item.data() }))));
  const recipients = getRecipients(audience, users, orders);
  for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    recipients.slice(i, i + BATCH_SIZE).forEach(user => {
      batch.set(doc(collection(db, 'notifications')), { ...notification, userId: user.id, isRead: false });
    });
    await batch.commit();
  }
  return recipients.length;
};
