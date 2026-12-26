// manages all customer orders in  Alizay Baking app.
// saves new orders, finds order details, 
// shows customer orders, updates order status,
// tracks orders live ,allows customers cancel  order until placed status


import { collection, doc, addDoc, getDoc, getDocs, updateDoc, query, where, orderBy, onSnapshot, serverTimestamp, increment } from 'firebase/firestore';
import { db } from './config';
import { CANCELLABLE_STATUSES } from '../constants/orderConstants';
import { isInStock } from '../utils/stock';
import { toNumber, getDiscount } from '../utils/pricing';

// Firestore refuses documents over 1 MB; leave room for field names and extra letters
const MAX_ORDER_CHARS = 900000;

// Product photos saved inside the order can make it too big, so drop them when needed.
// The customer's own design photos are never dropped silently.
export const fitOrderSize = (orderData) => {
  if (JSON.stringify(orderData).length <= MAX_ORDER_CHARS) return orderData;
  const smaller = {
    ...orderData,
    products: (orderData.products || []).map(p => (String(p.image || '').startsWith('data:') ? { ...p, image: null } : p)),
  };
  if (JSON.stringify(smaller).length > MAX_ORDER_CHARS) {
    throw new Error('The design photos in this order are too large. Please remove one or use smaller photos.');
  }
  return smaller;
};

// Compare the cart with the live menu just before ordering
export const checkCartAgainstMenu = async (cartItems) => {
  const ids = [...new Set(cartItems.map(item => item.productId))];
  const products = {};
  try {
    await Promise.all(ids.map(async (id) => {
      const snap = await getDoc(doc(db, 'products', id));
      products[id] = snap.exists() ? snap.data() : null;
    }));
  } catch (error) {
    console.error('Error checking the menu:', error);
    throw new Error('Could not check availability. Please check your internet connection and try again.');
  }

  const unavailable = [];
  const priceChanges = {};
  for (const item of cartItems) {
    const product = products[item.productId];
    if (!isInStock(product)) {
      unavailable.push(item);
    } else if (
      toNumber(product.price) !== toNumber(item.productPrice) ||
      getDiscount(product.discount) !== getDiscount(item.discount)
    ) {
      priceChanges[item.productId] = { price: toNumber(product.price), discount: getDiscount(product.discount) };
    }
  }
  return { unavailable, priceChanges };
};

// Save a new order to Firestore and add 1 to user's order count
export const placeOrder = async (orderData) => {
  // Prepare order with timestamps and default status
  const newOrderData = {
    ...fitOrderSize(orderData),
    status: orderData.status || 'placed',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    isCustom: orderData.isCustom || false
  };

  let orderId;
  try {
    const docRef = await addDoc(collection(db, 'orders'), newOrderData);
    orderId = docRef.id;
  } catch (error) {
    console.error('Error placing order:', error);
    throw new Error('Failed to place order. Please try again.');
  }

  // The order is saved from here on. A problem with the counter must not be
  // reported as a failed order, or the customer would order twice.
  if (orderData.userId && orderData.userId !== 'guest') {
    try {
      await updateDoc(doc(db, 'users', orderData.userId), { orderCount: increment(1) });
    } catch (error) {
      console.warn('Order saved, but the order count was not updated:', error?.message);
    }
  }

  return orderId;
};

// searches  order using its ID , gets its details from Firebase.
export const getOrderById = async (orderId) => {
  try {
    const docRef = doc(db, 'orders', orderId);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() };
    } else {
      throw new Error('Order not found');
    }
  } catch (error) {
    console.error('Error fetching order by ID:', error);
    throw new Error('Failed to fetch order details.');
  }
};

// Load all orders for one customer (newest first)
export const getUserOrders = async (userId) => {
  try {
    const ordersRef = collection(db, 'orders');
    const q = query(
      ordersRef,
      where('userId', '==', userId)
    );

    const querySnapshot = await getDocs(q);
    const orders = [];
    querySnapshot.forEach((doc) => {
      orders.push({ id: doc.id, ...doc.data() });
    });

    // Sort newest first locally
    orders.sort((a, b) => {
      const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : a.createdAt ? new Date(a.createdAt) : new Date(0);
      const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : b.createdAt ? new Date(b.createdAt) : new Date(0);
      return dateB - dateA;
    });

    return orders;
  } catch (error) {
    console.error('Error fetching user orders:', error);
    throw new Error('Failed to load your orders.');
  }
};

// Change an order's status in Firestore
export const updateOrderStatus = async (orderId, newStatus) => {
  try {
    const docRef = doc(db, 'orders', orderId);
    await updateDoc(docRef, {
      status: newStatus,
      updatedAt: serverTimestamp()
    });
    return true;
  } catch (error) {
    console.error('Error updating order status:', error);
    throw new Error('Failed to update status.');
  }
};

// Listen live to status changes for one order
export const subscribeToOrder = (orderId, callback, onProblem = () => { }) => {
  try {
    const docRef = doc(db, 'orders', orderId);
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        callback({ ...docSnap.data(), id: docSnap.id });
      } else {
        onProblem('Order not found');
      }
    }, (error) => {
      console.error('Error listening to order:', error);
      onProblem('Could not load this order. Please try again.');
    });

    return unsubscribe;
  } catch (error) {
    console.error('Error setting up order subscription:', error);
    throw error;
  }
};

// Cancel an order only while the bakery has not accepted it yet
export const cancelOrder = async (orderId) => {
  try {
    const docRef = doc(db, 'orders', orderId);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) {
      throw new Error('Order not found');
    }

    const orderData = docSnap.data();
    if (!CANCELLABLE_STATUSES.includes(orderData.status || 'placed')) {
      throw new Error('Order cannot be cancelled at this stage.');
    }

    await updateDoc(docRef, {
      status: 'cancelled',
      updatedAt: serverTimestamp()
    });

    return true;
  } catch (error) {
    console.error('Error cancelling order:', error);
    throw new Error(error.message || 'Failed to cancel order.');
  }
};

// Listen live to all orders for one customer
export const subscribeToUserOrders = (userId, callback, onProblem = () => { }) => {
  try {
    const ordersRef = collection(db, 'orders');
    const q = query(
      ordersRef,
      where('userId', '==', userId)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const orders = [];
      snapshot.forEach((doc) => {
        orders.push({ id: doc.id, ...doc.data() });
      });
      callback(orders);
    }, (error) => {
      console.error('Error listening to user orders:', error);
      onProblem(error);
    });
    return unsubscribe;
  } catch (error) {
    console.error('Error setting up user orders subscription:', error);
    throw error;
  }
};
