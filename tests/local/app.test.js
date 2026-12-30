// The customer app's own code against the real rules in the emulator. If the rules
// become stricter than the app, customers could no longer order; these tests notice it.
import { afterAll, beforeAll, expect, it } from 'vitest';
import { doc, getDoc, getDocs, setDoc, collection } from 'firebase/firestore';
import { auth, database, db } from '../../customer-app/src/firebase/config';
import { deleteMyAccount } from '../../customer-app/src/firebase/accountService';
import { loginUser, logoutUser, registerUser } from '../../customer-app/src/firebase/authService';
import { getChatId, initializeChat, sendMessage } from '../../customer-app/src/firebase/chatService';
import { addToFavorites, removeFromFavorites } from '../../customer-app/src/firebase/favoritesService';
import { createNotification } from '../../customer-app/src/firebase/notificationService';
import { cancelOrder, getOrderById, getUserOrders, placeOrder } from '../../customer-app/src/firebase/orderService';
import { addAddress, deleteAddress, subscribeToAddresses, updateAddress } from '../../customer-app/src/firebase/addressService';
import { toLocalDateString } from '../../customer-app/src/utils/date';
import { PORTS, PROJECTS } from '../../customer-app/src/firebase/environments';
import { addReview, getAllProducts, getReviews } from '../../customer-app/src/firebase/productService';

const email = `new${Date.now()}@example.test`;
const password = 'pass1234';
let uid;

beforeAll(async () => {
  expect(database).toBe('local'); // never the real bakery
  // The menu, saved with the emulator's own admin word
  await fetch(`http://127.0.0.1:${PORTS.firestore}/v1/projects/${PROJECTS.local.projectId}/databases/(default)/documents/products/local-cake`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { name: { stringValue: 'Cake' }, category: { stringValue: 'Cakes' }, price: { integerValue: 1000 }, discount: { integerValue: 10 } } }),
  });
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

it('places, finds and cancels an order through the server function', async () => {
  const [product] = (await getAllProducts()).filter((item) => item.id === 'local-cake');
  const { orderId, orderNumber } = await placeOrder({
    userId: uid, userName: 'Hina', userPhone: '03001234567', paymentMethod: 'cod', fulfillmentType: 'pickup',
    deliveryDate: toLocalDateString(new Date(Date.now() + 2 * 86400000)), deliveryTime: '5 PM', totalAmount: 900,
    products: [{ productId: product.id, quantity: 1, customization: { size: '1lb' } }],
  });
  expect(orderNumber).toMatch(/^AB-\d+$/);
  expect((await getOrderById(orderId)).status).toBe('placed');
  expect((await getUserOrders(uid)).map((order) => order.id)).toContain(orderId);
  await cancelOrder(orderId);
  expect((await getOrderById(orderId)).status).toBe('cancelled');
});

it('keeps addresses in the account', async () => {
  const id = await addAddress(uid, { fullName: 'Hina', phone: '03001234567', address: 'House 1', city: 'Lahore' });
  await updateAddress(uid, { id, fullName: 'Hina', phone: '03001234567', address: 'House 2', city: 'Lahore' });
  const list = await new Promise((resolve, reject) => { const stop = subscribeToAddresses(uid, (all) => { stop?.(); resolve(all); }, reject); });
  expect(list).toMatchObject([{ id, address: 'House 2' }]);
  await deleteAddress(uid, id);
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

it('chooses notifications', async () => {
  await setDoc(doc(db, 'users', uid), { offersEnabled: true, notificationsEnabled: false }, { merge: true });
  expect((await getDoc(doc(db, 'users', uid))).data()).toMatchObject({ offersEnabled: true, notificationsEnabled: false, name: 'Hina' });
});

it('deletes the account for good, but not with a wrong password', async () => {
  await expect(deleteMyAccount('wrong-password')).rejects.toThrow('This password is not right.');
  expect((await getDoc(doc(db, 'users', uid))).exists()).toBe(true);
  await deleteMyAccount(password);
  expect(auth.currentUser).toBeNull();
  await expect(loginUser(email, password)).rejects.toThrow();
  // the same email can start again, with nothing from before
  const again = (await registerUser(email, password, 'Hina', '03001234567')).uid;
  await loginUser(email, password);
  expect(again).not.toBe(uid);
  expect(await getUserOrders(again)).toEqual([]);
});
