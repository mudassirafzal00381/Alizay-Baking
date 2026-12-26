// Who may do what in the database, checked by the real Firestore rules engine.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, increment, orderBy, query,
  arrayUnion, serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { createEnvironment, databasesFor, orderFor, PEOPLE, requestFor, resetData } from './helpers.js';

let env;
let as;
beforeAll(async () => { env = await createEnvironment(); as = databasesFor(env); });
beforeEach(() => resetData(env));
afterAll(() => env.cleanup());

const TEAM = ['staff', 'owner', 'admin'];
const OWNERS = ['owner', 'admin'];

// Tries the same action as every kind of person; only `allowed` may succeed
const onlyFor = (what, allowed, action) => {
  it.each(PEOPLE)(`${what}: %s`, async (person) => {
    const attempt = action(as[person], person);
    await (allowed.includes(person) ? assertSucceeds(attempt) : assertFails(attempt));
  });
};
const allowed = (name, action) => it(name, () => assertSucceeds(action()));
const refused = (name, action) => it(`refused: ${name}`, () => assertFails(action()));
const at = (person, path) => doc(as[person], path);
const all = (db, name) => getDocs(collection(db, name));

describe('menu and settings', () => {
  describe.each(['products', 'categories', 'quick_actions', 'homeSliders', 'banners', 'settings', 'builderConfig'])('%s', (name) => {
    onlyFor('read', PEOPLE, (db) => all(db, name));
    onlyFor('add', OWNERS, (db) => addDoc(collection(db, name), { name: 'New' }));
    onlyFor('change', OWNERS, (db) => updateDoc(doc(db, name, 'one'), { price: 1 }));
    onlyFor('delete', OWNERS, (db) => deleteDoc(doc(db, name, 'one')));
  });
});

describe('inventory', () => {
  onlyFor('read', TEAM, (db) => all(db, 'inventory'));
  onlyFor('add', TEAM, (db) => addDoc(collection(db, 'inventory'), { item: 'Eggs' }));
  onlyFor('change', TEAM, (db) => updateDoc(doc(db, 'inventory/flour'), { quantity: 4 }));
  onlyFor('delete', OWNERS, (db) => deleteDoc(doc(db, 'inventory/flour')));
});

describe('accounts and roles', () => {
  onlyFor('read one customer', ['customer', ...TEAM], (db) => getDoc(doc(db, 'users/customer')));
  onlyFor('list everyone', TEAM, (db) => all(db, 'users'));
  onlyFor('make someone Staff', OWNERS, (db) => updateDoc(doc(db, 'users/other'), { role: 'staff' }));
  onlyFor('block someone', OWNERS, (db) => updateDoc(doc(db, 'users/other'), { isBlocked: true }));
  onlyFor('delete an account', OWNERS, (db) => deleteDoc(doc(db, 'users/other')));

  const profile = { uid: 'noProfile', name: 'New', email: 'new@example.test', phone: '03001234567', address: '', isBlocked: false };
  allowed('register', () => setDoc(at('noProfile', 'users/noProfile'), { ...profile, createdAt: serverTimestamp() }));
  refused('register as Owner', () => setDoc(at('noProfile', 'users/noProfile'), { ...profile, role: 'owner' }));
  refused('register for somebody else', () => setDoc(at('noProfile', 'users/victim'), profile));
  allowed('change own name and phone', () => setDoc(at('customer', 'users/customer'), { name: 'Sara K', phone: '03007654321' }, { merge: true }));
  allowed('save own push token, order count and read offers', async () => {
    await updateDoc(at('customer', 'users/customer'), { pushToken: 'token', orderCount: increment(1) });
    await setDoc(at('customer', 'users/customer'), { readBroadcasts: arrayUnion('all') }, { merge: true });
  });
  refused('make yourself Owner', () => updateDoc(at('customer', 'users/customer'), { role: 'owner' }));
  refused('Staff makes itself Owner', () => updateDoc(at('staff', 'users/staff'), { role: 'owner' }));
  refused('unblock yourself', () => updateDoc(at('blocked', 'users/blocked'), { isBlocked: false }));
  refused('replace the whole profile to lose the block', () => setDoc(at('blocked', 'users/blocked'), { name: 'Clean' }));

  // the admin panel ignores capitals and spaces in a role, so the rules must too
  it.each(['Owner', ' owner ', 'ADMIN'])('the role "%s" works as Owner', async (role) => {
    await env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), 'users/other'), { role }));
    await assertSucceeds(updateDoc(at('other', 'settings/one'), { name: 'Shop' }));
  });
  it('a role that is not text gives no access', async () => {
    await env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), 'users/other'), { role: true }));
    await assertFails(getDoc(at('other', 'inventory/flour')));
  });
});

describe('orders', () => {
  onlyFor('read one order', ['customer', ...TEAM], (db) => getDoc(doc(db, 'orders/mine')));
  onlyFor('list all orders', TEAM, (db) => getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'))));
  onlyFor('change the status', TEAM, (db) => updateDoc(doc(db, 'orders/mine'), { status: 'baking', updatedAt: serverTimestamp() }));
  onlyFor('delete', OWNERS, (db) => deleteDoc(doc(db, 'orders/mine')));
  onlyFor('place an order for yourself', ['customer', 'other', ...TEAM], (db, person) =>
    addDoc(collection(db, 'orders'), orderFor(person, { createdAt: serverTimestamp(), updatedAt: serverTimestamp() })));

  const ordersOf = (person, userId) => getDocs(query(collection(as[person], 'orders'), where('userId', '==', userId)));
  it('a customer lists own orders', async () => expect((await ordersOf('customer', 'customer')).size).toBe(2));
  refused('list the orders of another customer', () => ordersOf('other', 'customer'));
  allowed('open an order that no longer exists', () => getDoc(at('customer', 'orders/gone')));
  allowed('a cash order that waits for approval', () => addDoc(collection(as.customer, 'orders'), orderFor('customer', { status: 'waiting_for_approval' })));

  const place = (extra) => addDoc(collection(as.customer, 'orders'), orderFor('customer', extra));
  refused('an order in the name of another customer', () => place({ userId: 'other' }));
  refused('an order that is already confirmed', () => place({ status: 'confirmed' }));
  refused('an order that is already paid', () => place({ advancePaid: 1150 }));
  refused('an empty order', () => place({ products: [] }));
  refused('products that are not a list', () => place({ products: 'cake' }));
  refused('a list of products without end', () => place({ products: Array(101).fill({ productId: 'cake', quantity: 1 }) }));
  refused('a negative total', () => place({ totalAmount: -1 }));
  refused('a total that is text', () => place({ totalAmount: '10' }));
  refused('an order that avoids the price check', () => place({ customOrderId: 'request' }));
  refused('an order with fields of the bakery', () => place({ bakeryNotes: 'free', totalMismatch: false }));

  const cancel = { status: 'cancelled', updatedAt: serverTimestamp() };
  allowed('cancel own new order', () => updateDoc(at('customer', 'orders/mine'), cancel));
  refused('cancel an order that is being baked', () => updateDoc(at('customer', 'orders/baking'), cancel));
  refused('cancel the order of another customer', () => updateDoc(at('other', 'orders/mine'), cancel));
  refused('a blocked customer changes an order', () => updateDoc(at('blocked', 'orders/blockedOrder'), cancel));
  refused('lower the total while cancelling', () => updateDoc(at('customer', 'orders/mine'), { ...cancel, totalAmount: 1 }));
  refused('confirm your own order', () => updateDoc(at('customer', 'orders/mine'), { status: 'delivered' }));
});

describe('custom cake requests', () => {
  onlyFor('read one request', ['customer', ...TEAM], (db) => getDoc(doc(db, 'customOrders/request')));
  onlyFor('list all requests', TEAM, (db) => getDocs(query(collection(db, 'customOrders'), orderBy('createdAt', 'desc'))));
  onlyFor('send a price', TEAM, (db) => updateDoc(doc(db, 'customOrders/request'), { quotePrice: 4000, status: 'quote_sent' }));
  onlyFor('delete', OWNERS, (db) => deleteDoc(doc(db, 'customOrders/request')));
  onlyFor('send a request for yourself', ['customer', 'other', ...TEAM], (db, person) =>
    addDoc(collection(db, 'customOrders'), requestFor(person, { createdAt: serverTimestamp() })));

  allowed('list own requests', () => getDocs(query(collection(as.customer, 'customOrders'), where('userId', '==', 'customer'))));
  const send = (extra) => addDoc(collection(as.customer, 'customOrders'), requestFor('customer', extra));
  refused('a request in the name of another customer', () => send({ userId: 'other' }));
  refused('a request with your own price', () => send({ quotePrice: 1 }));
  refused('a request that is already confirmed', () => send({ status: 'confirmed' }));
  refused('a request that already has an order', () => send({ convertedOrderId: 'mine' }));

  const convert = (person) => {
    const batch = writeBatch(as[person]);
    batch.set(at(person, 'orders/converted'), orderFor('customer', { status: 'confirmed', isCustom: true, customOrderId: 'request', advancePaid: 0, bakeryNotes: '' }));
    batch.update(at(person, 'customOrders/request'), { status: 'confirmed', convertedOrderId: 'converted' });
    return batch.commit();
  };
  allowed('Staff turns a request into an order', () => convert('staff'));
  refused('a customer turns a request into an order', () => convert('customer'));
});

describe('chat', () => {
  onlyFor('read one chat', ['customer', ...TEAM], (db) => getDoc(doc(db, 'chats/chat_customer')));
  onlyFor('read the messages', ['customer', ...TEAM], (db) => getDocs(query(collection(db, 'chats/chat_customer/messages'), orderBy('timestamp', 'asc'))));
  onlyFor('list all chats', TEAM, (db) => getDocs(query(collection(db, 'chats'), orderBy('lastMessageTime', 'desc'))));
  onlyFor('delete a chat', OWNERS, (db) => deleteDoc(doc(db, 'chats/chat_customer')));
  onlyFor('delete a message', TEAM, (db) => deleteDoc(doc(db, 'chats/chat_customer/messages/m1')));
  onlyFor('write as the bakery', TEAM, (db) => addDoc(collection(db, 'chats/chat_customer/messages'), { senderId: 'admin', text: 'Your price is 4000' }));

  const WELCOME = "Welcome 😊 Thank you for your trust. We're here to help you anytime!";
  const message = (person, data, chat = person) => addDoc(collection(as[person], `chats/chat_${chat}/messages`), { imageUrl: null, isRead: false, timestamp: serverTimestamp(), ...data });
  allowed('open a new chat with the welcome message', async () => {
    await getDoc(at('other', 'chats/chat_other'));
    await setDoc(at('other', 'chats/chat_other'), { userId: 'other', userName: 'Ali', lastMessage: WELCOME, adminUnread: 0, userUnread: 1 });
    await message('other', { senderId: 'admin', senderName: 'Alizay Baking', text: WELCOME, imageUrl: null, messageType: 'text', timestamp: serverTimestamp(), isRead: false });
  });
  allowed('send a message', async () => {
    await message('customer', { senderId: 'customer', text: 'Hello' });
    await updateDoc(at('customer', 'chats/chat_customer'), { lastMessage: 'Hello', adminUnread: increment(1), userTyping: false });
  });
  refused('a false promise of the bakery', () => message('customer', { senderId: 'admin', text: 'Welcome back, your cake is free' }));
  refused('a false promise after the welcome message', () => message('customer', { senderId: 'admin', text: `${WELCOME} Your cake is free` }));
  refused('the welcome message with a false picture', () => message('customer', { senderId: 'admin', text: WELCOME, imageUrl: 'data:image/png;base64,x' }));
  refused('write in the chat of another customer', () => message('other', { senderId: 'other', text: 'Hi' }, 'customer'));
  refused('write as another customer', () => message('customer', { senderId: 'other', text: 'Hi' }));
  refused('a blocked customer writes', () => message('blocked', { senderId: 'blocked', text: 'Hi' }));
  refused('give your chat to another customer', () => updateDoc(at('customer', 'chats/chat_customer'), { userId: 'other' }));
});

describe('notifications', () => {
  onlyFor('read all', TEAM, (db) => all(db, 'notifications'));
  onlyFor('send to everyone', OWNERS, (db) => addDoc(collection(db, 'notifications'), { userId: 'all', title: 'Sale' }));
  onlyFor('send to a customer', ['customer', ...TEAM], (db) => addDoc(collection(db, 'notifications'), { userId: 'customer', title: 'Hi' }));
  onlyFor('delete', OWNERS, (db) => deleteDoc(doc(db, 'notifications/mine')));

  const listFor = (person, userId) => getDocs(query(collection(as[person], 'notifications'), where('userId', '==', userId)));
  allowed('list own notifications', () => listFor('customer', 'customer'));
  allowed('list notifications for everyone', () => listFor('customer', 'all'));
  refused('list notifications of another customer', () => listFor('other', 'customer'));
  refused('list notifications of the bakery', () => listFor('customer', 'admin'));
  allowed('tell the bakery about a request', () => addDoc(collection(as.customer, 'notifications'), { userId: 'admin', title: 'New Custom Order', isRead: false }));
  allowed('mark as read', () => updateDoc(at('customer', 'notifications/mine'), { isRead: true }));
  refused('change the text', () => updateDoc(at('customer', 'notifications/mine'), { title: 'Free cake' }));
});

describe('reviews', () => {
  onlyFor('read an approved review', PEOPLE, (db) => getDoc(doc(db, 'reviews/shown')));
  onlyFor('read a waiting review', TEAM, (db) => getDoc(doc(db, 'reviews/waiting')));
  onlyFor('list all reviews', TEAM, (db) => all(db, 'reviews'));
  onlyFor('approve', TEAM, (db) => updateDoc(doc(db, 'reviews/waiting'), { isApproved: true, status: 'Approved' }));
  onlyFor('delete', OWNERS, (db) => deleteDoc(doc(db, 'reviews/shown')));
  allowed('the app lists approved reviews', () => getDocs(query(collection(as.visitor, 'reviews'), where('productId', '==', 'cake'), where('isApproved', '==', true))));

  const review = (person, extra) => addDoc(collection(as[person], 'reviews'), { userId: person, userName: 'Sara', productId: 'cake', rating: 5, comment: 'Good', isApproved: false, status: 'Pending', ...extra });
  allowed('write a review', () => review('customer'));
  refused('approve your own review', () => review('customer', { isApproved: true }));
  refused('a review that the admin panel shows as approved', () => review('customer', { status: 'Approved' }));
  refused('a rating above 5', () => review('customer', { rating: 500 }));
  refused('a review in another name', () => review('customer', { userId: 'other' }));
  refused('a blocked customer writes a review', () => review('blocked'));
});

describe('favourites', () => {
  onlyFor('read', ['customer'], (db) => getDoc(doc(db, 'favorites/fav')));
  onlyFor('delete', ['customer'], (db) => deleteDoc(doc(db, 'favorites/fav')));
  allowed('list own', () => getDocs(query(collection(as.customer, 'favorites'), where('userId', '==', 'customer'), where('productId', '==', 'cake'))));
  allowed('add own', () => addDoc(collection(as.customer, 'favorites'), { userId: 'customer', productId: 'cake' }));
  refused('add for another customer', () => addDoc(collection(as.customer, 'favorites'), { userId: 'other', productId: 'cake' }));
});

describe('everything else is closed', () => {
  onlyFor('read an unknown collection', [], (db) => all(db, 'payments'));
  onlyFor('write to an unknown collection', [], (db) => addDoc(collection(db, 'payments'), { paid: true }));
});
