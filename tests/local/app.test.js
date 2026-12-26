// The customer app's own code against the real rules in the emulator. If the rules
// become stricter than the app, customers could no longer order; these tests notice it.
import { afterAll, beforeAll, expect, it } from 'vitest';
import { doc, getDoc, getDocs, collection } from 'firebase/firestore';
import { auth, database, db } from '../../customer-app/src/firebase/config';
import { loginUser, logoutUser, registerUser } from '../../customer-app/src/firebase/authService';
import { getChatId, initializeChat, sendMessage } from '../../customer-app/src/firebase/chatService';
import { addToFavorites, removeFromFavorites } from '../../customer-app/src/firebase/favoritesService';
import { createNotification } from '../../customer-app/src/firebase/notificationService';
import { cancelOrder, getOrderById, getUserOrders, placeOrder } from '../../customer-app/src/firebase/orderService';
import { addReview, getAllProducts, getReviews } from '../../customer-app/src/firebase/productService';

const email = `new${Date.now()}@example.test`;
const password = 'pass1234';
let uid;

beforeAll(async () => {
  expect(database).toBe('local'); // never the real bakery
  uid = (await registerUser(email, password, 'Hina', '03001234567')).uid;
  await loginUser(email, password);
});
afterAll(() => logoutUser());

it('registers a customer without any role', async () => {
  expect(auth.currentUser.uid).toBe(uid);
  const profile = (await getDoc(doc(db, 'users', uid))).data();
  expect(profile).toMatchObject({ name: 'Hina', isBlocked: false });
  expect(profile.role).toBeUndefined();
});

it('reads the menu', async () => {
  expect(Array.isArray(await getAllProducts())).toBe(true);
  expect(Array.isArray(await getReviews())).toBe(true);
});

it('places, finds and cancels an order', async () => {
  const placed = await placeOrder({
    userId: uid, userName: 'Hina', userPhone: '03001234567', totalAmount: 1500, paymentMethod: 'Cash on Delivery',
    products: [{ productId: 'cake', name: 'Cake', price: 1500, quantity: 1 }],
  });
  const id = placed?.id || placed?.orderId || placed;
  expect((await getOrderById(id)).status).toBe('placed');
  expect((await getUserOrders(uid)).map((order) => order.id)).toContain(id);
  await cancelOrder(id);
  expect((await getOrderById(id)).status).toBe('cancelled');
});

it('opens a chat with the welcome message and writes to the bakery', async () => {
  const chatId = await initializeChat(uid, 'Hina');
  expect(chatId).toBe(getChatId(uid));
  await sendMessage(chatId, uid, 'Hina', 'Salam');
  const messages = (await getDocs(collection(db, `chats/${chatId}/messages`))).docs.map((d) => d.data());
  expect(messages.map((m) => m.senderId).sort()).toEqual(['admin', uid].sort());
});

it('saves favorites, a review and a notification for the bakery', async () => {
  await addToFavorites(uid, 'cake');
  await removeFromFavorites(uid, 'cake');
  expect(await addReview({ userId: uid, userName: 'Hina', productName: 'Cake', rating: 5, comment: 'Good' })).toMatchObject({ success: true });
  expect(await createNotification('admin', 'New order', 'Hina has ordered', 'order')).toBeTruthy();
});
