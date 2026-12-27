// Stage 5: what somebody with a free customer account, or with a stolen password, may try.
import { describe, it } from 'vitest';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { addDoc, collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { orderFor, requestFor } from './helpers.js';
import { OWNERS, setUp, TEAM } from './people.js';

const { as, shared, onlyFor, allowed, refused, at } = setUp('demo-alizay-attacks');
const PHOTO = `data:image/jpeg;base64,${'A'.repeat(4000)}`;
const PROGRAM = `data:text/html;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`;
const SVG = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64')}`;
const FALSE_PICTURES = [['a web page', PROGRAM], ['an SVG', SVG], ['a link that spies', 'https://example.test/spy.png'], ['a script link', 'javascript:alert(1)'], ['too much', `data:image/png;base64,${'A'.repeat(900001)}`]];
const seed = (docs) => shared.env.withSecurityRulesDisabled(async (context) => {
  for (const [path, data] of Object.entries(docs)) await setDoc(doc(context.firestore(), path), data);
});

describe('the own profile', () => {
  const me = (change) => updateDoc(at('customer', 'users/customer'), change);
  it.each([{ role: 'owner' }, { role: 'staff' }, { isBlocked: false, role: 'admin' }, { uid: 'owner' }, { accessChangedBy: 'owner' }, { credit: 5000 }, { name: 'A'.repeat(101) },
    { address: 'A'.repeat(501) }, { pushToken: 'A'.repeat(301) }, { name: { first: 'x' } }, { orderCount: 'many' }, { readBroadcasts: ['A'.repeat(50000)] }])('refused: %j', (change) => assertFails(me(change)));
  it('refused: the email of somebody else', async () => {
    const db = shared.env.authenticatedContext('customer', { email: 'sara@example.test' }).firestore();
    await assertFails(updateDoc(doc(db, 'users/customer'), { email: 'owner@example.test' }));
    await assertSucceeds(updateDoc(doc(db, 'users/customer'), { email: 'Sara@example.test' }));
  });
  allowed('everything the app saves', () => me({
    name: 'Sara K', phone: '03001234567', address: 'House 1', pushToken: 'ExponentPushToken[1]', tokenUpdatedAt: serverTimestamp(), orderCount: 3, readBroadcasts: ['a', 'b'], notificationsEnabled: true, offersEnabled: false,
  }));
  allowed('offers on WhatsApp, on and off', async () => { await me({ whatsappOffers: true }); await me({ whatsappOffers: false }); });
  refused('something else as the wish for offers', () => me({ whatsappOffers: 'yes' }));
  allowed('remove the phone from push messages', () => me({ pushToken: null }));
  refused('a new account with a role', () => setDoc(at('noProfile', 'users/noProfile'), { uid: 'noProfile', name: 'X', role: 'owner' }));
  refused('a new account with other things', () => setDoc(at('noProfile', 'users/noProfile'), { uid: 'noProfile', name: 'X', credit: 1 }));
  allowed('a new account', () => setDoc(at('noProfile', 'users/noProfile'), { uid: 'noProfile', name: 'X', email: '', phone: '0300', address: '', isBlocked: false, createdAt: serverTimestamp() }));
});

describe('giving access', () => {
  const change = (db, person, extra) => updateDoc(doc(db, 'users/other'), { role: 'staff', accessChangedBy: person, accessChangedAt: serverTimestamp(), ...extra });
  onlyFor('a role with the own signature', OWNERS, (db, person) => change(db, person));
  refused('a role without a signature', () => updateDoc(at('owner', 'users/other'), { role: 'staff' }));
  refused('a role signed with another name', () => change(as.owner, 'admin'));
  refused('a role that does not exist', () => change(as.owner, 'owner', { role: 'god' }));
  refused('an owner removes the own role', () => updateDoc(at('owner', 'users/owner'), { role: 'customer', accessChangedBy: 'owner', accessChangedAt: serverTimestamp() }));
});

describe('chat', () => {
  const send = (extra, person = 'customer') => addDoc(collection(as[person], 'chats/chat_customer/messages'), {
    senderId: person, senderName: 'Sara', text: 'Hi', imageUrl: null, orderInfo: null, messageType: 'text', timestamp: serverTimestamp(), isRead: false, ...extra,
  });
  allowed('a message', () => send({}));
  allowed('a real photo', () => send({ imageUrl: PHOTO, messageType: 'image' }));
  allowed('a photo as large as the app makes them', () => send({ imageUrl: `data:image/jpeg;base64,${'A'.repeat(700000)}`, messageType: 'image' }));
  allowed('a custom cake request', () => send({ messageType: 'custom_order', customCakeId: 'request' }));
  it.each(FALSE_PICTURES)('refused: %s as a picture', (_name, imageUrl) => assertFails(send({ imageUrl, messageType: 'image' })));
  refused('a book', () => send({ text: 'A'.repeat(10001) }));
  refused('other fields', () => send({ html: '<b>' }));
  refused('a false time', () => send({ timestamp: new Date(0) }));
  refused('a message in the name of the bakery', () => send({ senderId: 'admin', text: 'Your order is free' }));
  refused('Staff rewrites what a customer said', () => updateDoc(at('staff', 'chats/chat_customer/messages/m1'), { text: 'I will pay double' }));
  refused('other things in the chat itself', () => updateDoc(at('customer', 'chats/chat_customer'), { credit: 1 }));
});

describe('a stopped account', () => {
  const writes = {
    'a chat message': () => addDoc(collection(as.customer, 'chats/chat_customer/messages'), { senderId: 'customer', text: 'Hi', timestamp: serverTimestamp() }),
    'a review': () => addDoc(collection(as.customer, 'reviews'), { userId: 'customer', rating: 5, comment: 'x', isApproved: false }),
    'a favourite': () => addDoc(collection(as.customer, 'favorites'), { userId: 'customer', productId: 'cake' }),
    'an order of the old app': () => addDoc(collection(as.customer, 'orders'), orderFor('customer')),
    'a request of the old app': () => addDoc(collection(as.customer, 'customOrders'), requestFor('customer')),
    'a notification': () => addDoc(collection(as.customer, 'notifications'), { userId: 'admin', title: 'x' }),
  };
  it.each(Object.entries(writes))('cannot write %s, and can again an hour later', async (_what, write) => {
    await assertSucceeds(write());
    await seed({ 'muted/customer': { until: new Date(Date.now() + 60000) } });
    await assertFails(write());
    await seed({ 'muted/customer': { until: new Date(Date.now() - 1000) } });
    await assertSucceeds(write());
  });
  refused('frees itself', async () => { await seed({ 'muted/customer': { until: new Date(Date.now() + 60000) } }); return deleteDoc(at('customer', 'muted/customer')); });
});

describe('requests, notifications and reviews', () => {
  it.each(FALSE_PICTURES.slice(0, 4))('refused: %s as a design photo', (_name, designImageUrl) => assertFails(addDoc(collection(as.customer, 'customOrders'), requestFor('customer', { designImageUrl }))));
  allowed('a request with a photo', () => addDoc(collection(as.customer, 'customOrders'), requestFor('customer', { designImageUrl: PHOTO })));

  const tell = (extra) => addDoc(collection(as.customer, 'notifications'), { userId: 'admin', title: 'New Custom Order 🛒', body: 'Sara has requested a custom order.', type: 'custom_order', customCakeId: 'request', isRead: false, createdAt: serverTimestamp(), ...extra });
  allowed('the notice of the old app', () => tell({}));
  refused('a long notice', () => tell({ body: 'A'.repeat(301) }));
  refused('a false security notice', () => tell({ type: 'security' }));
  refused('other things in a notice', () => tell({ link: 'https://example.test' }));

  const review = (extra) => addDoc(collection(as.customer, 'reviews'), { userId: 'customer', userName: 'Sara', productName: 'Cake', rating: 5, comment: 'Good', isApproved: false, status: 'Pending', createdAt: new Date(), userInitials: 'SA', ...extra });
  allowed('a review', () => review({}));
  refused('a book as a review', () => review({ comment: 'A'.repeat(3001) }));
  refused('other things in a review', () => review({ image: SVG }));
  refused('Staff writes a better review for a customer', () => updateDoc(at('owner', 'reviews/shown'), { comment: 'The best bakery' }));
  allowed('Staff sets reports of a review back', () => updateDoc(at('staff', 'reviews/shown'), { reports: 0, status: 'Approved', isApproved: true }));
  refused('Staff invents reports', () => updateDoc(at('staff', 'reviews/shown'), { reports: 9 }));
  refused('a customer reports without the server', () => updateDoc(at('customer', 'reviews/shown'), { reports: 1 }));
  allowed('Staff shows a review', () => updateDoc(at('staff', 'reviews/waiting'), { isApproved: true, status: 'Approved' }));
});

describe('money', () => {
  const line = { amount: 500, method: 'bank', reference: 'ABC123', by: 'staff', byName: 'Sam' };
  onlyFor('look at the payments of an order', TEAM, async (db) => getDocs(collection(db, 'orders/mine/payments')));
  onlyFor('see the money of all orders together', OWNERS, async (db) => getDocs(collectionGroup(db, 'payments')));
  onlyFor('hide a refund', [], (db) => updateDoc(doc(db, 'orders/mine'), { refunded: 0, moneyHeld: 0 }));
  refused('an order that says that money was given back', () => addDoc(collection(as.customer, 'orders'), orderFor('customer', { refunded: 100, moneyHeld: 100 })));
  onlyFor('save a payment without the server', [], (db) => setDoc(doc(db, 'orders/mine/payments/p1'), line));
  onlyFor('mark an order as paid', [], (db) => updateDoc(doc(db, 'orders/mine'), { advancePaid: 1150 }));
  onlyFor('free a used transaction ID', [], (db) => deleteDoc(doc(db, 'paymentReferences/x')));
  refused('an order that says that no advance is needed', () => addDoc(collection(as.customer, 'orders'), orderFor('customer', { advanceRequired: 0 })));
  refused('an order that says that the phone was checked', () => addDoc(collection(as.customer, 'orders'), orderFor('customer', { phoneVerified: true })));
  onlyFor('note that the customer was called', TEAM, (db, person) => updateDoc(doc(db, 'orders/mine'), { phoneCheckedAt: serverTimestamp(), phoneCheckedBy: person }));
  refused('note a call in another name', () => updateDoc(at('staff', 'orders/mine'), { phoneCheckedAt: serverTimestamp(), phoneCheckedBy: 'owner' }));
});

describe('two-step login', () => {
  const login = (person, second) => shared.env.authenticatedContext(person, second ? { firebase: { sign_in_second_factor: 'totp' } } : undefined).firestore();
  const config = (twoStep, signOutAfter = 720) => ({ twoStep, signOutAfter });
  onlyFor('read the settings', TEAM, (db) => getDoc(doc(db, 'security/config')));
  onlyFor('change the sign-out', OWNERS, (db) => setDoc(doc(db, 'security/config'), config(false, 30)));
  onlyFor('read who got access', OWNERS, (db) => getDocs(collection(db, 'securityEvents')));
  onlyFor('hide a line about access', [], (db) => setDoc(doc(db, 'securityEvents/e1'), { text: 'nothing happened' }));
  refused('an owner locks everybody out', () => setDoc(at('owner', 'security/config'), config(true)));
  it.each([[config(false, 0)], [config(false, 100000)], [{ twoStep: false }], [{ ...config(false), extra: 1 }]])('refused: %j', (data) => assertFails(setDoc(at('owner', 'security/config'), data)));

  it('makes a stolen password useless', async () => {
    await assertSucceeds(getDocs(collection(login('staff', false), 'orders')));
    await assertSucceeds(setDoc(doc(login('owner', true), 'security/config'), config(true)));
    for (const person of ['staff', 'owner']) {
      const thief = login(person, false);
      const real = login(person, true);
      await assertFails(getDocs(collection(thief, 'orders')));
      await assertFails(getDocs(collection(thief, 'users')));
      await assertFails(updateDoc(doc(thief, 'customOrders/request'), { quotePrice: 1 }));
      await assertFails(setDoc(doc(thief, 'security/config'), config(false)));
      await assertSucceeds(getDoc(doc(thief, 'security/config'))); // to know that a code is needed
      await assertSucceeds(getDocs(collection(real, 'orders')));
      await assertSucceeds(getDocs(collection(real, 'users')));
    }
    await assertFails(setDoc(doc(login('owner', false), 'products/one'), { price: 1 }));
    // Customers notice nothing
    await assertSucceeds(getDoc(at('customer', 'orders/mine')));
  });
});

describe('guessing', () => {
  it.each(['orders/mine', 'customOrders/request', 'users/customer', 'chats/chat_customer', 'chats/chat_customer/messages/m1', 'notifications/mine', 'favorites/fav'])('a customer cannot read %s of somebody else', (path) => assertFails(getDoc(at('other', path))));
  it('and cannot list what belongs to others', async () => {
    for (const name of ['orders', 'customOrders', 'users', 'chats', 'orderLimits', 'muted', 'writeCounts', 'teamDevices', 'paymentReferences', 'counters']) await assertFails(getDocs(collection(as.other, name)));
  });
});

describe('the daily counts of visits', () => {
  const place = 'visitCounts/2026-12-27';
  onlyFor('reading them', TEAM, (db) => getDoc(doc(db, place)));
  refused('nobody changes them, not even the owner', () => setDoc(at('owner', place), { total: 1 }));
  refused('a customer raises them', () => setDoc(at('customer', place), { total: 1 }));
});
