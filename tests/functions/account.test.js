// "Delete my account" (functions/account.js)
import { beforeEach, describe, expect, it } from 'vitest';
import accountModule from '../../functions/account.js';
import { adminAuth, adminDb, HttpsError } from '../fakes/functions.js';
import { addAccount, failNext, getData, listData, resetFake, seed, state } from '../fakes/store.js';

const NOW = new Date('2026-12-26T10:00:00Z');
const api = accountModule.createAccountApi({ db: adminDb, auth: adminAuth, HttpsError, clock: () => NOW });
const as = (uid, minutesAgo = 1) => ({ auth: { uid, token: { auth_time: NOW.getTime() / 1000 - minutesAgo * 60 } } });
const remove = (context = as('sara'), data = { confirm: 'delete' }) => api.deleteAccount(data, context);
const PRIVATE = ['Sara', '03001234567', 'sara@example.test', 'House 7', 'Happy Birthday Ali', 'data:image/jpeg;base64,PHOTO', 'ring the bell'];
const order = (extra) => ({
  orderNumber: 'AB-1', source: 'ios', userId: 'sara', userName: 'Sara', userPhone: '03001234567', userEmail: 'sara@example.test',
  deliveryAddress: 'House 7', deliveryCity: 'Lahore', specialInstructions: 'ring the bell', bakeryNotes: 'for Sara', totalAmount: 1950, subtotal: 1800,
  deliveryFee: 150, advancePaid: 0, paymentMethod: 'cod', deliveryDate: '2026-12-20', createdAt: NOW, status: 'delivered', campaign: { source: 'instagram' },
  products: [{ productId: 'cake', productName: 'Truffle', quantity: 1, productPrice: 1000, unitPrice: 900, customization: { size: '2lb', message: 'Happy Birthday Ali', designImageUrl: 'data:image/jpeg;base64,PHOTO' } }],
  ...extra,
});

beforeEach(() => {
  resetFake();
  addAccount('sara@example.test', 'pass1234', 'sara');
  addAccount('ali@example.test', 'pass1234', 'ali');
  seed({
    'users/sara': { name: 'Sara', phone: '03001234567', pushToken: 'ExponentPushToken[1]' }, 'users/sara/addresses/home': { address: 'House 7' },
    'users/ali': { name: 'Ali' }, 'users/ali/addresses/home': { address: 'House 8' },
    'orders/old': order(), 'orders/old/history/h1': { by: 'sara', byName: 'Sara', action: 'created' }, 'orders/old/history/h2': { by: 'staff', byName: 'Sam', action: 'status' },
    'orders/open': order({ status: 'baking', orderNumber: 'AB-2' }), 'orders/alis': order({ userId: 'ali', userName: 'Ali' }),
    'customOrders/wish': { userId: 'sara', userName: 'Sara', designImageUrl: 'data:image/jpeg;base64,PHOTO' }, 'customOrders/alis': { userId: 'ali' },
    'chats/chat_sara': { userId: 'sara', lastMessage: 'Hi' }, 'chats/chat_sara/messages/m1': { text: 'Hi', imageUrl: 'data:image/jpeg;base64,PHOTO' },
    'chats/chat_ali/messages/m1': { text: 'Hello' },
    'favorites/f1': { userId: 'sara' }, 'favorites/f2': { userId: 'ali' }, 'reviews/r1': { userId: 'sara', userName: 'Sara' }, 'reviews/r2': { userId: 'ali' },
    'notifications/n1': { userId: 'sara' }, 'notifications/n2': { userId: 'admin', customCakeId: 'wish', body: 'Sara wants a cake' }, 'notifications/n3': { userId: 'all' },
  });
});

describe('deleting an account', () => {
  it('removes the login, the profile and everything the customer has written or sent', async () => {
    await expect(remove()).resolves.toEqual({ deleted: true, openOrders: 1 });
    ['users/sara', 'users/sara/addresses/home', 'customOrders/wish', 'chats/chat_sara', 'chats/chat_sara/messages/m1', 'favorites/f1', 'reviews/r1', 'notifications/n1', 'notifications/n2']
      .forEach((path) => expect(getData(path), path).toBeUndefined());
    expect([...state().accounts.keys()]).toEqual(['ali@example.test']);
  });

  it('keeps the bill of a finished order, without anything about the customer', async () => {
    await remove();
    const bill = getData('orders/old');
    expect(bill).toMatchObject({ orderNumber: 'AB-1', totalAmount: 1950, status: 'delivered', source: 'ios', userId: 'deleted', userName: 'Deleted customer', products: [{ productName: 'Truffle', quantity: 1, customization: { size: '2lb' } }] });
    PRIVATE.forEach((text) => expect(JSON.stringify([bill, getData('orders/old/history/h1')])).not.toContain(text));
    expect(getData('orders/old/history/h2').byName).toBe('Sam');
  });

  it('keeps what is needed to deliver an open order, and forgets it afterwards', async () => {
    await remove();
    expect(getData('orders/open')).toMatchObject({ deliveryAddress: 'House 7', userPhone: '03001234567', userId: 'deleted', userEmail: '', accountDeleted: true });
    const ref = adminDb.collection('orders').doc('open');
    await expect(api.finishOrder(ref, getData('orders/open'))).resolves.toBe(false);
    await ref.update({ status: 'delivered' });
    await expect(api.finishOrder(ref, getData('orders/open'))).resolves.toBe(true);
    PRIVATE.forEach((text) => expect(JSON.stringify(getData('orders/open'))).not.toContain(text));
    await expect(api.finishOrder(ref, getData('orders/open'))).resolves.toBe(false); // must not start itself again
  });

  it('does not touch anybody else', async () => {
    const others = ['users/ali', 'users/ali/addresses/home', 'orders/alis', 'customOrders/alis', 'chats/chat_ali/messages/m1', 'favorites/f2', 'reviews/r2', 'notifications/n3'];
    const before = others.map(getData);
    await remove();
    expect(others.map(getData)).toEqual(before);
    expect(listData('users').map(({ id }) => id)).toEqual(['ali']);
  });

  it('can be tried again when it stopped in the middle', async () => {
    failNext('delete', 'favorites/f1');
    await expect(remove()).rejects.toThrow('fake failure');
    expect(state().accounts.has('sara@example.test')).toBe(true);
    await remove();
    expect(getData('favorites/f1')).toBeUndefined();
    expect(state().accounts.has('sara@example.test')).toBe(false);
  });

  it('works for a guest who only has a phone number', async () => {
    seed({ 'orders/guests': order({ userId: 'guest1' }) });
    await expect(remove(as('guest1'))).resolves.toMatchObject({ deleted: true });
    expect(getData('orders/guests').userPhone).toBe('');
  });
});

describe('who may delete', () => {
  const nothingDeleted = () => expect(getData('users/sara')).toBeDefined();
  it.each([[{}, 'log in'], [as('sara', 11), 'log in again'], [{ auth: { uid: 'sara', token: {} } }, 'log in again']])('refuses %j', async (context, message) => {
    await expect(remove(context)).rejects.toThrow(message);
    nothingDeleted();
  });
  it.each([undefined, null, {}, { confirm: true }, { confirm: 'delete', uid: 'ali' }])('refuses the request %j', async (data) => {
    await expect(api.deleteAccount(data, as('sara'))).rejects.toThrow('confirm');
    nothingDeleted();
  });
  it.each(['owner', 'staff', 'admin', ' Owner '])('refuses the role "%s", also when blocked', async (role) => {
    seed({ 'users/sara': { name: 'Sara', role, isBlocked: true } });
    await expect(remove()).rejects.toThrow('bakery team');
    nothingDeleted();
  });
});
