import { addDoc, collection, doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { getStatusMessage, statusLabel } from '../utils/orderStatus';

// Change the status of an order and tell the customer.
// The list on screen can be old, so the saved status is checked first: otherwise
// an order that the customer has just cancelled would be baked anyway.
export const changeOrderStatus = async (order, status) => {
  const orderRef = doc(db, 'orders', order.id);
  const latest = await getDoc(orderRef);
  if (!latest.exists()) throw new Error('This order no longer exists.');
  const current = latest.data().status || 'placed';
  if (current === status) return;
  if (current !== (order.status || 'placed')) {
    throw new Error(`This order has changed in the meantime. Its status is now "${statusLabel(current)}".`);
  }
  await updateDoc(orderRef, { status, updatedAt: serverTimestamp() });

  if (!order.userId || order.userId === 'guest') return;
  try {
    await addDoc(collection(db, 'notifications'), {
      ...getStatusMessage(order.id, status),
      userId: order.userId,
      type: 'order',
      orderId: order.id,
      isRead: false,
      createdAt: serverTimestamp()
    });
  } catch (error) {
    // the status itself has been saved
    console.error('Error creating status notification:', error);
  }
};
