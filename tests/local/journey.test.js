// One order from beginning to end on the real server: ordered on the website, Android and iPhone,
// seen live in the admin panel, status changed, customer told, delivered, reviewed (Stage 8).
import { afterAll, beforeAll, expect, it } from 'vitest';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { addDoc, collection, doc, getDoc, getDocs, onSnapshot, orderBy, query, updateDoc, where } from 'firebase/firestore';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth, database, db as panel } from '../../src/firebase/config.js';
import { changeOrderStatus, markOpened } from '../../src/services/orders.js';
import { PORTS, PROJECTS } from '../../src/firebase/environments.js';
import { getSourceKey } from '../../src/utils/orderSource.js';
import { isNewOrder } from '../../src/utils/orderStatus.js';
import { callFunction, signIn } from './call.js';
import { addDocs, createAccount } from './data.js';

const run = `j${Date.now().toString(36)}`;
const password = 'pass1234';
const people = { customer: `c${run}`, staff: `s${run}` };
const staff = { uid: people.staff, name: 'Sam' };
const tomorrow = new Date(Date.now() + 53 * 3600000).toISOString().slice(0, 10); // the day after: everything needs 24 hours
const live = new Map(); // what the admin panel shows
let env;
let phone; // the database as the customer sees it
let visitor;
let token;
let stop;

beforeAll(async () => {
  expect(database).toBe('local'); // never the real bakery
  await addDocs({
    [`products/${run}`]: { name: 'Cake', category: 'Cakes', price: 1000 },
    [`users/${people.customer}`]: { name: 'Sara' },
    [`users/${people.staff}`]: { name: 'Sam', role: 'staff' },
  });
  for (const uid of Object.values(people)) await createAccount({ uid, email: `${uid}@example.test`, password });
  token = await signIn(`${people.customer}@example.test`, password);
  await signInWithEmailAndPassword(auth, `${people.staff}@example.test`, password);
  env = await initializeTestEnvironment({ projectId: PROJECTS.local.projectId, firestore: { host: '127.0.0.1', port: PORTS.firestore } });
  phone = env.authenticatedContext(people.customer).firestore();
  visitor = env.unauthenticatedContext().firestore();
  stop = onSnapshot(query(collection(panel, 'orders'), orderBy('createdAt', 'desc')), (list) => list.docs.forEach((item) => live.set(item.id, { id: item.id, ...item.data() })));
});
afterAll(async () => { stop?.(); await signOut(auth); await env?.cleanup(); });

it.each([['website', '1:000000000000:web:demo-website'], ['android', '1:1:android:demo'], ['ios', '1:1:ios:demo']])('from %s to the review', async (source, appId) => {
  const { result, error } = await callFunction('placeOrder', {
    key: `journey-${run}-${source}`, userName: 'Sara', userPhone: '03217654321', fulfillmentType: 'pickup', deliveryDate: tomorrow,
    deliveryTime: '5 PM', paymentMethod: 'cod', items: [{ productId: run, quantity: 1, customization: { size: '2lb' } }], expectedTotal: 2000,
  }, { token, appId });
  expect(error).toBeUndefined();
  const { orderId, orderNumber } = result;

  // The bakery sees it without a refresh, with the right badge, marked "New"
  await expect.poll(() => live.get(orderId)?.orderNumber, { timeout: 20000 }).toBe(orderNumber);
  expect(getSourceKey(live.get(orderId))).toBe(source);
  expect(isNewOrder(live.get(orderId))).toBe(true);
  await markOpened('orders', live.get(orderId), staff);
  await expect.poll(() => isNewOrder(live.get(orderId)), { timeout: 15000 }).toBe(false);

  // Every step is seen live on the customer's phone
  const seen = [];
  const stopPhone = onSnapshot(doc(phone, 'orders', orderId), (item) => { if (item.data().status !== seen.at(-1)) seen.push(item.data().status); });
  await expect.poll(() => seen.length, { timeout: 15000 }).toBe(1);
  const steps = ['confirmed', 'baking', 'out_for_delivery', 'delivered'];
  for (const status of steps) {
    await changeOrderStatus(live.get(orderId), status, staff);
    await expect.poll(() => live.get(orderId).status, { timeout: 15000 }).toBe(status);
    await expect.poll(() => seen.at(-1), { timeout: 15000 }).toBe(status);
  }
  stopPhone();
  expect(seen).toEqual(['placed', ...steps]);

  // One message for the order and one for every step, and the server has worked on each of them
  const messages = async () => (await getDocs(query(collection(phone, 'notifications'), where('userId', '==', people.customer)))).docs.map((item) => item.data()).filter((item) => item.orderId === orderId);
  await expect.poll(async () => (await messages()).filter((item) => item.sent).length, { timeout: 45000 }).toBe(5);
  expect(await messages()).toHaveLength(5);
  const history = (await getDocs(collection(panel, 'orders', orderId, 'history'))).docs.map((item) => item.data().to).sort();
  expect(history).toEqual(['placed', ...steps].sort());

  // A review is public only after the bakery has read it
  const { id } = await addDoc(collection(phone, 'reviews'), { userId: people.customer, userName: 'Sara', userInitials: 'SA', productName: 'Cake', rating: 5, comment: `From ${source}`, isApproved: false, status: 'Pending', createdAt: new Date() });
  await expect(getDoc(doc(visitor, 'reviews', id))).rejects.toThrow();
  await updateDoc(doc(panel, 'reviews', id), { status: 'Approved', isApproved: true });
  expect((await getDoc(doc(visitor, 'reviews', id))).data().comment).toBe(`From ${source}`);
});

it('gives an old list no chance to overwrite what the customer did', async () => {
  const { result: { orderId } } = await callFunction('placeOrder', {
    key: `journey-${run}-cancel`, userName: 'Sara', userPhone: '03217654321', fulfillmentType: 'pickup', deliveryDate: tomorrow,
    deliveryTime: '5 PM', paymentMethod: 'cod', items: [{ productId: run, quantity: 1, customization: { size: '1lb' } }], expectedTotal: 1000,
  }, { token });
  await expect.poll(() => live.has(orderId), { timeout: 20000 }).toBe(true);
  const old = { ...live.get(orderId) };
  await env.withSecurityRulesDisabled((context) => updateDoc(doc(context.firestore(), 'orders', orderId), { status: 'cancelled' }));
  await expect(changeOrderStatus(old, 'baking', staff)).rejects.toThrow('has changed in the meantime');
  expect((await getDoc(doc(phone, 'orders', orderId))).data().status).toBe('cancelled');
});
