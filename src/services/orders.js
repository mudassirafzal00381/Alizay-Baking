import { addDoc, collection, doc, getDoc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase/config';
import { getStatusMessage, statusLabel } from '../utils/orderStatus';

// Adds a change of an order and its line in the history to the same batch: firestore.rules
// refuses one without the other. `person` is the signed-in account { uid, name }.
export const addHistory = (batch, orderRef, person, line) => {
  const change = doc(collection(orderRef, 'history'));
  batch.set(change, { ...line, by: person.uid, byName: person.name ?? 'No name', at: serverTimestamp() });
  return change.id;
};

// Not marked "New" any more, for everybody in the bakery
export const markOpened = (listName, item, person) =>
  updateDoc(doc(db, listName, item.id), { openedAt: serverTimestamp(), openedBy: person.uid })
    .catch((error) => console.error('Could not mark as opened:', error));

// Change the status of an order and tell the customer.
// The list on screen can be old, so the saved status is checked first: otherwise
// an order that the customer has just cancelled would be baked anyway.
export const changeOrderStatus = async (order, status, person) => {
  const orderRef = doc(db, 'orders', order.id);
  const latest = await getDoc(orderRef);
  if (!latest.exists()) throw new Error('This order no longer exists.');
  const current = latest.data().status || 'placed';
  if (current === status) return;
  if (current !== (order.status || 'placed')) {
    throw new Error(`This order has changed in the meantime. Its status is now "${statusLabel(current)}".`);
  }
  const batch = writeBatch(db);
  const lastChange = addHistory(batch, orderRef, person, { action: 'status', from: current, to: status });
  batch.update(orderRef, { status, updatedAt: serverTimestamp(), lastChange });
  await batch.commit();

  if (!order.userId || ['guest', 'deleted'].includes(order.userId)) return;
  try {
    await addDoc(collection(db, 'notifications'), {
      ...getStatusMessage(order, status),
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
