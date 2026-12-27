// manages all customer orders in  Alizay Baking app.
// saves new orders, finds order details, 
// shows customer orders, updates order status,
// tracks orders live ,allows customers cancel  order until placed status


import { collection, doc, getDoc, getDocs, query, where, onSnapshot, serverTimestamp, writeBatch } from 'firebase/firestore';
import { auth, db } from './config';
import { askServer, submitOnce } from './serverService';
import { CANCELLABLE_STATUSES } from '../constants/orderConstants';
import { isInStock } from '../utils/stock';
import { toNumber, getDiscount } from '../utils/pricing';

// The menu as it is now, for the things in the cart: { id: product or null }
export const loadCartProducts = async (cartItems) => {
  const ids = [...new Set(cartItems.map(item => item.productId))];
  const products = await Promise.all(ids.map(async (id) => {
    const snap = await getDoc(doc(db, 'products', id));
    return [id, snap.exists() ? snap.data() : null];
  }));
  return Object.fromEntries(products);
};

// The times of a day that are already full. Without an answer nothing is marked: the server decides again.
export const getFullSlots = (date) => askServer('fullSlots', { date }).then(({ full }) => full).catch(() => []);

// Compare the cart with the live menu just before ordering
export const checkCartAgainstMenu = async (cartItems) => {
  let products;
  try {
    products = await loadCartProducts(cartItems);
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

// What the server needs to know about one cart item. It takes name, price and discount from the menu.
const toOrderItem = ({ productId, quantity, customization = {} }) => ({
  productId,
  quantity,
  customization: Object.fromEntries(['size', 'flavor', 'message', 'themeColor', 'specialInstructions', 'designImageUrl']
    .filter(key => customization[key])
    .map(key => [key, customization[key]])),
});

// Send the order to the bakery's server, which checks and saves it.
// Returns { orderId, orderNumber, status, subtotal, deliveryFee, totalAmount }.
export const placeOrder = ({ userId, products, totalAmount, ...details }) =>
  submitOnce('placeOrder', userId, {
    ...details,
    items: products.map(toOrderItem),
    expectedTotal: totalAmount, // the total on the screen: the server refuses the order if it is different
  });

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

    // The change and its line in the order's history are saved together
    const profile = await getDoc(doc(db, 'users', auth.currentUser.uid));
    const change = doc(collection(docRef, 'history'));
    const batch = writeBatch(db);
    batch.update(docRef, { status: 'cancelled', updatedAt: serverTimestamp(), lastChange: change.id });
    batch.set(change, {
      action: 'status',
      from: orderData.status || 'placed',
      to: 'cancelled',
      by: auth.currentUser.uid,
      byName: profile.data()?.name ?? 'No name',
      at: serverTimestamp()
    });
    await batch.commit();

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
