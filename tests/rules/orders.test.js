// Orders, their history, custom requests and addresses in the real Firestore rules engine.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { createEnvironment, orderFor, requestFor, resetData } from './helpers.js';
import { NAMES, OWNERS, TEAM, setUp } from './people.js';

const { allowed, as, at, onlyFor, refused } = setUp('demo-alizay-orders');

describe('orders', () => {
  onlyFor('read one order', ['customer', ...TEAM], (db) => getDoc(doc(db, 'orders/mine')));
  onlyFor('list all orders', TEAM, (db) => getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'))));
  // The admin panel saves the new status and its line in the history together
  const change = (db, person, { order = {}, line = {}, id = 'h1' } = {}) => {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders/mine'), { status: 'baking', updatedAt: serverTimestamp(), lastChange: id, ...order });
    if (line) batch.set(doc(db, `orders/mine/history/${id}`), { action: 'status', from: 'placed', to: 'baking', by: person, byName: NAMES[person] || 'No name', at: serverTimestamp(), ...line });
    return batch.commit();
  };
  onlyFor('change the status', TEAM, (db, person) => change(db, person));
  refused('change the status without the history', () => updateDoc(at('staff', 'orders/mine'), { status: 'baking', updatedAt: serverTimestamp() }));
  refused('name a history line that does not exist', () => change(as.staff, 'staff', { line: null }));
  refused('write the change in the name of a colleague', () => change(as.staff, 'staff', { line: { by: 'owner', byName: 'Olivia' } }));
  refused('sign with another name', () => change(as.staff, 'staff', { line: { byName: 'Olivia' } }));
  refused('write another time in the history', () => change(as.staff, 'staff', { line: { at: new Date(2020, 1, 1) } }));
  refused('write another old status in the history', () => change(as.staff, 'staff', { line: { from: 'pending' } }));
  refused('write another new status in the history', () => change(as.staff, 'staff', { line: { to: 'confirmed' } }));
  refused('a status that does not exist', () => change(as.staff, 'staff', { order: { status: 'free' }, line: { to: 'free' } }));
  refused('use one history line for two changes', async () => {
    await change(as.staff, 'staff');
    return updateDoc(at('staff', 'orders/mine'), { status: 'delivered', updatedAt: serverTimestamp() });
  });
  it.each(['totalAmount', 'source', 'orderNumber', 'channel', 'products', 'userId', 'advancePaid', 'createdAt'])('refused: the bakery changes "%s" of an order', async (field) => {
    await assertFails(updateDoc(at('owner', 'orders/mine'), { [field]: 1 }));
    await assertFails(change(as.owner, 'owner', { order: { [field]: 1 } }));
  });
  onlyFor('read the history', TEAM, async (db) => getDocs(collection(db, 'orders/mine/history')));
  it.each(TEAM)('refused: %s changes or deletes the history', async (person) => {
    await change(as[person], person);
    await assertFails(deleteDoc(at(person, 'orders/mine/history/h1')));
    await assertFails(updateDoc(at(person, 'orders/mine/history/h1'), { byName: 'Nobody' }));
  });
  onlyFor('mark as seen', TEAM, (db, person) => updateDoc(doc(db, 'orders/mine'), { openedAt: serverTimestamp(), openedBy: person }));
  refused('mark as seen in the name of a colleague', () => updateDoc(at('staff', 'orders/mine'), { openedAt: serverTimestamp(), openedBy: 'owner' }));
  onlyFor('write down that the customer says the advance is sent', TEAM, (db, person) => updateDoc(doc(db, 'orders/mine'), { depositReportedAt: serverTimestamp(), depositReportedBy: person }));
  refused('write that down in the name of a colleague, or for another time', async () => {
    await assertFails(updateDoc(at('staff', 'orders/mine'), { depositReportedAt: new Date(2020, 1, 1), depositReportedBy: 'staff' }));
    return updateDoc(at('staff', 'orders/mine'), { depositReportedAt: serverTimestamp(), depositReportedBy: 'owner' });
  });
  onlyFor('put an order back to "awaiting confirmation"', TEAM, (db, person) => change(db, person, { order: { status: 'awaiting_confirmation' }, line: { to: 'awaiting_confirmation' } }));
  refused('make an order that says how it is confirmed: only the server does that', () => addDoc(collection(as.customer, 'orders'), orderFor('customer', { confirmBy: 'call' })));
  onlyFor('read or change the order counter', [], (db) => setDoc(doc(db, 'counters/orders'), { next: 1 }));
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
  it.each([{ source: 'website' }, { source: 'android' }, { orderNumber: 'AB-1' }, { channel: 'whatsapp' }, { claimedPlatform: 'ios' }, { openedAt: 1 }, { lastChange: 'x' }])(
    'refused: a forged %j', (extra) => assertFails(place(extra)));
  refused('the bakery saves an order without the server', () => addDoc(collection(as.staff, 'orders'), orderFor('guest', { status: 'confirmed', source: 'admin', channel: 'phone' })));
  refused('an order with fields of the bakery', () => place({ bakeryNotes: 'free', totalMismatch: false }));

  const cancel = { status: 'cancelled', updatedAt: serverTimestamp() };
  allowed('cancel own new order', () => updateDoc(at('customer', 'orders/mine'), cancel));
  refused('cancel an order that is being baked', () => updateDoc(at('customer', 'orders/baking'), cancel));
  refused('cancel the order of another customer', () => updateDoc(at('other', 'orders/mine'), cancel));
  refused('a blocked customer changes an order', () => updateDoc(at('blocked', 'orders/blockedOrder'), cancel));
  allowed('cancel own order with a line in the history', () => {
    const batch = writeBatch(as.customer);
    batch.update(at('customer', 'orders/mine'), { ...cancel, lastChange: 'c1' });
    batch.set(at('customer', 'orders/mine/history/c1'), { action: 'status', from: 'placed', to: 'cancelled', by: 'customer', byName: 'Sara', at: serverTimestamp() });
    return batch.commit();
  });
  refused('lower the total while cancelling', () => updateDoc(at('customer', 'orders/mine'), { ...cancel, totalAmount: 1 }));
  refused('confirm your own order', () => updateDoc(at('customer', 'orders/mine'), { status: 'delivered' }));
});

describe('addresses', () => {
  const home = { fullName: 'Sara', phone: '03001234567', address: 'House 1', city: 'Lahore' };
  onlyFor('save and read', ['customer'], async (db) => {
    await setDoc(doc(db, 'users/customer/addresses/a1'), home);
    await getDocs(collection(db, 'users/customer/addresses'));
    await deleteDoc(doc(db, 'users/customer/addresses/a1'));
  });
  refused('other things in an address', () => setDoc(at('customer', 'users/customer/addresses/a1'), { ...home, photo: 'x' }));
  allowed('area, landmark and map link', () => setDoc(at('customer', 'users/customer/addresses/a1'), { ...home, area: 'Saddar', landmark: 'Near the mosque', mapLink: 'https://maps.app.goo.gl/AbC' }));
  refused('a book as a landmark', () => setDoc(at('customer', 'users/customer/addresses/a1'), { ...home, landmark: 'A'.repeat(1000) }));
  refused('a book in an address', () => setDoc(at('customer', 'users/customer/addresses/a1'), { ...home, address: 'A'.repeat(501) }));
});

// The last step of Stage 2, once customers have the new app: see docs/ORDERS.md
describe('after the old app is closed', () => {
  let strict;
  beforeAll(async () => { strict = await createEnvironment({ project: 'demo-alizay-strict', change: (rules) => rules.replace('oldAppMayOrder() { return true; }', 'oldAppMayOrder() { return false; }') }); await resetData(strict); });
  afterAll(() => strict.cleanup());
  it('refuses orders and requests that do not come from the server', async () => {
    const db = strict.authenticatedContext('customer').firestore();
    await assertFails(addDoc(collection(db, 'orders'), orderFor('customer')));
    await assertFails(addDoc(collection(db, 'customOrders'), requestFor('customer')));
    await assertSucceeds(getDoc(doc(db, 'orders/mine')));
  });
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
  refused('a request with a forged source', () => send({ source: 'website' }));
  refused('a request with a forged number', () => send({ orderNumber: 'AB-1' }));
  refused('Staff changes the source of a request', () => updateDoc(at('staff', 'customOrders/request'), { source: 'website' }));
  refused('a request that already has an order', () => send({ convertedOrderId: 'mine' }));

  const convert = (person, extra = {}, requestId = 'request') => {
    const batch = writeBatch(as[person]);
    batch.set(at(person, 'orders/converted'), orderFor('customer', { status: 'confirmed', isCustom: true, customOrderId: requestId, advancePaid: 0, bakeryNotes: '', lastChange: 'h1', ...extra }));
    batch.set(at(person, 'orders/converted/history/h1'), { action: 'created', from: '', to: 'confirmed', by: person, byName: NAMES[person] || 'No name', at: serverTimestamp() });
    batch.update(at(person, `customOrders/${requestId}`), { status: 'confirmed', convertedOrderId: 'converted' });
    return batch.commit();
  };
  allowed('Staff turns a request into an order', () => convert('staff'));
  allowed('the order keeps the number and source of the request', () => convert('staff', { source: 'ios', orderNumber: 'AB-1005' }, 'numbered'));
  refused('the order gets another source than the request', () => convert('staff', { source: 'website', orderNumber: 'AB-1005' }, 'numbered'));
  refused('the order hides the number of the request', () => convert('staff', { source: 'ios' }, 'numbered'));
  refused('a source is added to an old request', () => convert('staff', { source: 'website' }));
  refused('convert the same request twice', async () => {
    await convert('staff');
    const batch = writeBatch(as.staff);
    batch.set(at('staff', 'orders/second'), orderFor('customer', { status: 'confirmed', customOrderId: 'request' }));
    batch.update(at('staff', 'customOrders/request'), { convertedOrderId: 'second' });
    return batch.commit();
  });
  refused('a customer turns a request into an order', () => convert('customer'));
});
