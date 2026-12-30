// Phase 2 of the website: how early, how far ahead, closed and full days, guests and the advance.
// The server decides all of it; these requests come straight to it, as from a changed browser.
import { beforeEach, describe, expect, it } from 'vitest';
import accountModule from '../../functions/account.js';
import ordersModule from '../../functions/orders.js';
import { adminDb, FieldValue, HttpsError } from '../fakes/functions.js';
import { getData, listData, resetFake, seed } from '../fakes/store.js';

const NOW = new Date('2026-06-16T04:00:00Z'); // 9 in the morning in Pakistan
let now;
let api;
let counter = 0;
const PICTURE = 'data:image/png;base64,iVBORw0KGgo=';
const CAKE = { productId: 'cake', quantity: 1, customization: { size: '2lb', message: 'Salgirah Mubarak' } };
const CUSTOM = { ...CAKE, customization: { ...CAKE.customization, designImageUrl: PICTURE } };
const WEDDING = { productId: 'wedding', quantity: 1, customization: { size: '10lb' } };
const BIRTHDAY = { productId: 'birthday', quantity: 1, customization: { size: '2lb' } };
const reason = (value) => ({ details: { reason: value } });
const inDays = (days) => new Date(NOW.getTime() + (days * 24 + 5) * 3600000).toISOString().slice(0, 10);
const order = (extra = {}) => ({
  key: `booking-test-key-${counter += 1}`, userName: 'Sara', userPhone: '0300-1234567', fulfillmentType: 'pickup', deliveryDate: inDays(2),
  deliveryTime: '5 PM', paymentMethod: 'cod', items: [CAKE], expectedTotal: 2000, ...extra,
});
const customer = { auth: { uid: 'sara', token: {} } };
const place = (extra) => api.placeOrder(order(extra), customer);
const guest = (extra, address = '39.1.1.1') => api.placeOrder(order({ confirmBy: 'call', ...extra }), { rawRequest: { headers: { 'x-forwarded-for': address } } });
const settings = (data) => seed({ 'settings/global': data });

beforeEach(() => {
  now = NOW;
  resetFake();
  api = ordersModule.createOrderApi({ db: adminDb, FieldValue, HttpsError, clock: () => now });
  seed({
    'users/sara': { name: 'Sara' }, 'users/staff': { name: 'Sam', role: 'staff' },
    'products/cake': { name: 'Truffle', category: 'Cakes', price: 1000 },
    'products/birthday': { name: 'Unicorn', category: 'Cakes', price: 1000, occasion: 'Birthday' },
    'products/wedding': { name: 'Royal', category: 'Wedding Cakes', price: 2000 },
    'products/slow': { name: 'Tower', category: 'Cakes', price: 1000, leadHours: 100 },
  });
});

describe('how early', () => {
  it('blocks a custom cake for the same day', async () => {
    await expect(place({ items: [CUSTOM], deliveryDate: inDays(0) })).rejects.toMatchObject({ ...reason('too-soon'), message: 'This order needs 24 hours. The earliest time is Wednesday, 17 June, 9:00 AM.' });
    expect(listData('orders')).toHaveLength(0);
    expect((await place({ items: [CUSTOM], deliveryDate: inDays(1) })).status).toBe('placed');
  });
  it('never lets a custom cake go below 24 hours, whatever is saved', async () => {
    settings({ customLeadHours: 2, defaultLeadHours: 0 });
    await expect(place({ items: [CUSTOM], deliveryDate: inDays(0) })).rejects.toMatchObject(reason('too-soon'));
  });
  it('needs 3 days for a wedding cake, 24 hours for the rest, and a product can have its own time', async () => {
    await expect(place({ items: [WEDDING], expectedTotal: 20000, deliveryDate: inDays(2) })).rejects.toMatchObject(reason('too-soon'));
    await place({ items: [WEDDING], expectedTotal: 20000, deliveryDate: inDays(3) });
    await expect(place({ deliveryDate: inDays(0) })).rejects.toMatchObject(reason('too-soon'));
    await expect(place({ items: [{ ...CAKE, productId: 'slow' }], deliveryDate: inDays(4) })).resolves.toBeTruthy();
    await expect(place({ items: [{ ...CAKE, productId: 'slow' }], deliveryDate: inDays(3) })).rejects.toMatchObject(reason('too-soon'));
  });
  it('takes the longest time of a mixed cart', async () => {
    const mixed = { items: [CAKE, WEDDING], expectedTotal: 22000 };
    await expect(place({ ...mixed, deliveryDate: inDays(1) })).rejects.toMatchObject({ details: { hours: 72 } });
    await place({ ...mixed, deliveryDate: inDays(3) });
  });
  it('follows what the owner has set', async () => {
    settings({ defaultLeadHours: 0, weddingLeadHours: 96 });
    expect((await place({ deliveryDate: inDays(0) })).status).toBe('waiting_for_approval');
    await expect(place({ items: [WEDDING], expectedTotal: 20000, deliveryDate: inDays(3) })).rejects.toMatchObject({ details: { hours: 96 } });
  });
});

describe('how far ahead', () => {
  it('takes a wedding cake 60 and 90 days ahead, not 91', async () => {
    const wedding = { items: [WEDDING], expectedTotal: 20000 };
    await place({ ...wedding, deliveryDate: inDays(60) });
    await place({ ...wedding, deliveryDate: inDays(90) });
    await expect(place({ ...wedding, deliveryDate: inDays(91) })).rejects.toMatchObject(reason('too-far'));
  });
  it('has 7 days for normal items, and the long time as soon as one event cake is in the cart', async () => {
    await place({ deliveryDate: inDays(7) });
    await expect(place({ deliveryDate: inDays(8) })).rejects.toMatchObject(reason('too-far'));
    await place({ items: [BIRTHDAY], deliveryDate: inDays(60) });
    await place({ items: [CUSTOM], deliveryDate: inDays(60) });
    await place({ items: [CAKE, WEDDING], expectedTotal: 22000, deliveryDate: inDays(60) });
  });
  it('follows Settings', async () => {
    settings({ orderDays: 14, eventDays: 30 });
    await place({ deliveryDate: inDays(14) });
    await expect(place({ items: [CUSTOM], deliveryDate: inDays(31) })).rejects.toMatchObject(reason('too-far'));
  });
  it('takes custom requests 90 days ahead', async () => {
    const request = (deliveryDate) => api.requestCustomOrder({ key: `booking-request-${counter += 1}`, category: 'Cakes', deliveryDate }, customer);
    await request(inDays(90));
    await expect(request(inDays(91))).rejects.toMatchObject(reason('too-far'));
  });
});

describe('closed and full days', () => {
  it('refuses a closed day with its reason, for orders and requests', async () => {
    settings({ closedDates: [{ date: inDays(2), reason: 'Eid' }] });
    await expect(place()).rejects.toMatchObject({ ...reason('closed'), message: 'We are closed on this day (Eid). Please choose another date.' });
    await expect(api.requestCustomOrder({ key: `booking-request-${counter += 1}`, category: 'Cakes', deliveryDate: inDays(2) }, customer)).rejects.toMatchObject(reason('closed'));
    await place({ deliveryDate: inDays(3) });
  });
  it('stops at the most orders of a day; a cancelled one gives its place back; the bakery itself may add more', async () => {
    settings({ maxOrdersPerDay: 2 });
    const { orderId } = await place();
    expect(await api.fullSlots({})).toEqual({ days: [] });
    await place();
    await expect(place()).rejects.toMatchObject(reason('day-full'));
    now = new Date(NOW.getTime() + 31000);
    expect(await api.fullSlots({})).toEqual({ days: [inDays(2)] });
    await place({ deliveryDate: inDays(3) });
    await api.placeOrder(order({ channel: 'phone' }), { auth: { uid: 'staff', token: {} } });
    seed({ [`orders/${orderId}`]: { ...getData(`orders/${orderId}`), status: 'cancelled' } });
    await expect(place()).rejects.toMatchObject(reason('day-full')); // the bakery's own one counts
  });
  it('gives the last place of a day to one of two customers', async () => {
    settings({ maxOrdersPerDay: 1 });
    const answers = await Promise.allSettled([place(), place()]);
    expect(answers.map((answer) => answer.status).sort()).toEqual(['fulfilled', 'rejected']);
  });
});

describe('a changed price or date', () => {
  it.each([[{ expectedTotal: 1 }, 'price-changed'], [{ expectedTotal: undefined }, 'price-changed'], [{ deliveryDate: '2026-12-31' }, 'too-far']])('refuses %j', async (extra, why) => {
    await expect(place(extra)).rejects.toMatchObject(reason(why));
    await expect(guest(extra)).rejects.toMatchObject(reason(why));
    expect(listData('orders')).toHaveLength(0);
  });
  it.each([{ deliveryDate: '2026-06-15' }, { deliveryDate: '2026-02-31x' }, { items: [{ ...CAKE, price: 1 }] }, { totalAmount: 1 }, { advanceRequired: 0 }, { phoneVerified: true }, { status: 'confirmed' }])('refuses %j', async (extra) => {
    await expect(place(extra)).rejects.toThrow();
    await expect(guest(extra)).rejects.toThrow();
    expect(listData('orders')).toHaveLength(0);
  });
});

describe('a guest without a code', () => {
  it('orders for pickup and delivery, and waits for the call of the bakery', async () => {
    const { orderId, status } = await guest({ confirmBy: 'whatsapp' });
    expect(status).toBe('awaiting_confirmation');
    expect(getData(`orders/${orderId}`)).toMatchObject({ userId: 'guest', userPhone: '03001234567', confirmBy: 'whatsapp', phoneVerified: false, status: 'awaiting_confirmation' });
    await guest({ fulfillmentType: 'delivery', deliveryAddress: 'House 1', deliveryCity: 'Rawalpindi', landmark: 'Near the park', expectedTotal: 2300 });
    expect(listData('notifications')).toHaveLength(0);
  });
  it('gets one order for one key, also when sent twice', async () => {
    const data = order({ confirmBy: 'call' });
    const answers = await Promise.all([api.placeOrder(data, {}), api.placeOrder(data, {})]);
    expect(answers[0].orderNumber).toBe(answers[1].orderNumber);
    expect(listData('orders')).toHaveLength(1);
  });
  it('is refused without a way to confirm, a real number, or with the hidden field', async () => {
    await expect(api.placeOrder(order(), {})).rejects.toMatchObject({ code: 'unauthenticated' });
    await expect(guest({ confirmBy: 'email' })).rejects.toThrow('how we may confirm');
    await expect(guest({ userPhone: '12345' })).rejects.toThrow('valid mobile');
    await expect(guest({ trap: 'http://spam.example' })).rejects.toThrow('could not be read');
    await expect(guest({ channel: 'phone' })).rejects.toThrow('may not be sent');
    expect(listData('orders')).toHaveLength(0);
  });
  it('can order three times a day with one number', async () => {
    for (let i = 0; i < 3; i += 1) await guest({}, `39.1.1.${i}`);
    await expect(guest({}, '39.1.1.9')).rejects.toMatchObject({ code: 'resource-exhausted' });
    expect(JSON.stringify(listData('orderLimits'))).not.toContain('0300');
  });
  it('is stopped after ten orders from one address, also with an invented address in front', async () => {
    const phone = (i) => ({ userPhone: `0300-12345${String(i).padStart(2, '0')}` });
    for (let i = 0; i < 10; i += 1) await guest(phone(i), `10.0.0.${i}, 39.1.1.1`);
    await expect(guest(phone(10), '10.0.0.99, 39.1.1.1')).rejects.toMatchObject({ code: 'resource-exhausted' });
    await guest(phone(11), '39.2.2.2');
    now = new Date(NOW.getTime() + 3700000);
    await guest(phone(12));
  });
  it('is stopped after sixty orders of all guests in an hour; customers with a login are not', async () => {
    for (let i = 0; i < 60; i += 1) await guest({ userPhone: `0301-12345${String(i).padStart(2, '0')}` }, `39.3.3.${i}`);
    await expect(guest({ userPhone: '0302-1234567' }, '39.4.4.4')).rejects.toThrow('without a login');
    await place();
  });
  it('asks for a custom cake with name and number', async () => {
    const request = (extra) => api.requestCustomOrder({ key: `booking-request-${counter += 1}`, category: 'Cakes', deliveryDate: inDays(5), userName: 'Omar', userPhone: '0333-4445555', confirmBy: 'whatsapp', ...extra }, {});
    const { requestId } = await request();
    expect(getData(`customOrders/${requestId}`)).toMatchObject({ userId: 'guest', userName: 'Omar', userPhone: '03334445555', confirmBy: 'whatsapp', phoneVerified: false });
    await expect(request({ userName: '' })).rejects.toThrow('Name');
    await expect(request({ userPhone: 'x' })).rejects.toThrow('valid mobile');
    await expect(request({ trap: 'x' })).rejects.toThrow('could not be read');
  });
  it('is forgotten when somebody proves the number and deletes the data', async () => {
    const { orderId } = await guest();
    seed({ [`orders/${orderId}`]: { ...getData(`orders/${orderId}`), status: 'delivered' }, 'orders/shop': { userId: 'guest', source: 'admin', userPhone: '03001234567', userName: 'Sara', status: 'delivered' } });
    const account = accountModule.createAccountApi({ db: adminDb, auth: { deleteUser: async () => {} }, HttpsError, clock: () => now });
    await account.deleteAccount({ confirm: 'delete' }, { auth: { uid: 'phone1', token: { phone_number: '+923001234567', auth_time: now.getTime() / 1000 } } });
    expect(getData(`orders/${orderId}`)).toMatchObject({ userId: 'deleted', userName: 'Deleted customer' });
    expect(getData('orders/shop').userName).toBe('Sara'); // typed in by the bakery, not made by this guest
  });
});

describe('the advance', () => {
  it('is half of a custom order, and of a large one when the owner says what is large', async () => {
    const required = async (extra) => getData(`orders/${(await place(extra)).orderId}`).advanceRequired;
    expect(await required({ items: [CUSTOM] })).toBe(1000);
    expect(await required()).toBe(0);
    settings({ advanceFrom: 10000 });
    expect(await required({ items: [WEDDING], expectedTotal: 20000, deliveryDate: inDays(5) })).toBe(10000);
    settings({ advancePercent: 30 });
    expect(await required({ items: [CUSTOM] })).toBe(600);
    settings({ advanceForCustom: false });
    expect(await required({ items: [CUSTOM] })).toBe(0);
  });
});
