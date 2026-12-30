// The server decides everything about an order (functions/orders.js)
import { beforeEach, describe, expect, it } from 'vitest';
import ordersModule from '../../functions/orders.js';
import { adminDb, FieldValue, HttpsError } from '../fakes/functions.js';
import { getData, listData, resetFake, seed } from '../fakes/store.js';

const NOW = new Date('2026-06-15T20:30:00Z'); // already 16 June, 01:30 in Pakistan
const api = ordersModule.createOrderApi({ db: adminDb, FieldValue, HttpsError, clock: () => NOW });
const ANDROID = '1:248332314974:android:abc';
const IOS = '1:248332314974:ios:abc';
const WEBSITE = '1:000000000000:web:demo-website';
const ADMIN_PANEL = '1:248332314974:web:54463403be70bca228c7cf';

let counter = 0;
const newKey = () => `test-key-number-${counter += 1}`;
const as = (uid, appId, token = {}) => ({ auth: { uid, token: { email: `${uid}@example.test`, ...token } }, ...(appId ? { app: { appId } } : {}) });
const order = (extra = {}) => ({
  key: newKey(), userName: 'Sara', userPhone: '0300-1234567', fulfillmentType: 'delivery', deliveryAddress: 'House 1', deliveryCity: 'Lahore',
  deliveryDate: '2026-06-18', deliveryTime: '5 PM', paymentMethod: 'cod',
  items: [{ productId: 'cake', quantity: 1, customization: { size: '2lb', message: 'Happy Birthday' } }],
  expectedTotal: 2100, ...extra,
});
const place = (extra, context = as('sara', ANDROID)) => api.placeOrder(order(extra), context);
const saved = () => listData('orders');

beforeEach(() => {
  resetFake();
  seed({
    'users/sara': { name: 'Sara', phone: '03001234567' }, 'users/blocked': { name: 'Bad', isBlocked: true },
    'users/staff': { name: 'Sam', role: 'staff' }, 'users/oldStaff': { name: 'Old', role: 'staff', isBlocked: true },
    'products/cake': { name: 'Truffle', category: 'Cakes', price: 1000, discount: 10, stock: 99, image: 'https://example.test/a.png' },
    'products/cookie': { name: 'Cookie', category: 'Cookies', price: 200 },
    'products/gone': { name: 'Brownie', category: 'Brownies', price: 100, stock: 0 },
    'products/free': { name: 'No price', category: 'Cookies' },
  });
});

describe('where an order comes from', () => {
  it.each([[ANDROID, 'android'], [IOS, 'ios'], [WEBSITE, 'website']])('App Check ID %s is %s', async (appId, source) => {
    await place({}, as('sara', appId));
    expect(saved()[0].source).toBe(source);
  });

  it('takes the source from App Check, not from what the app says', async () => {
    await place({ client: { platform: 'website', version: '1.0.0' } }, as('sara', ANDROID));
    expect(saved()[0]).toMatchObject({ source: 'android', appVersion: '1.0.0' });
    expect(saved()[0].claimedPlatform).toBeUndefined();
  });

  it.each([null, ADMIN_PANEL, 'nonsense'])('does not guess when App Check says %s', async (appId) => {
    await place({ client: { platform: 'ios' } }, as('sara', appId));
    expect(saved()[0]).toMatchObject({ source: 'unverified', claimedPlatform: 'ios' });
  });

  it('keeps the campaign tags of the website', async () => {
    await place({ client: { platform: 'website', campaign: { source: 'instagram', medium: '' } } }, as('sara', WEBSITE));
    expect(saved()[0].campaign).toEqual({ source: 'instagram' });
  });
});

describe('what a customer may not decide', () => {
  it.each([
    { source: 'website' }, { orderNumber: 'AB-1' }, { status: 'confirmed' }, { totalAmount: 1 }, { deliveryFee: 0 }, { discount: 500 },
    { advancePaid: 1950 }, { userId: 'other' }, { bakeryNotes: 'free' }, { customOrderId: 'x' }, { coupon: 'EID50' }, { couponCode: 'EXPIRED' },
  ])('refuses an order with %j', async (extra) => {
    await expect(place(extra)).rejects.toThrow('may not be sent');
    expect(saved()).toHaveLength(0);
  });

  it.each([
    [{ productId: 'cake', quantity: 1, price: 1 }], [{ productId: 'cake', quantity: 1, productPrice: 1 }], [{ productId: 'cake', quantity: 1, name: 'Free cake' }],
    [{ name: 'My cake', price: 1, quantity: 1 }], [{ productId: 'users/sara', quantity: 1 }],
  ])('refuses the item %j', async (...items) => {
    await expect(place({ items, expectedTotal: 151 })).rejects.toThrow();
    expect(saved()).toHaveLength(0);
  });

  it('refuses a forged total and tells the real one', async () => {
    await expect(place({ expectedTotal: 1 })).rejects.toMatchObject({ code: 'failed-precondition', details: { reason: 'price-changed', totalAmount: 2100 } });
    await expect(place({ expectedTotal: undefined })).rejects.toMatchObject({ code: 'failed-precondition' });
    expect(saved()).toHaveLength(0);
  });

  it.each(['whatsapp', 'admin', ''])('refuses the channel "%s" from a customer', async (channel) => {
    await expect(place({ channel })).rejects.toThrow();
    expect(saved()).toHaveLength(0);
  });
});

describe('prices, stock and details', () => {
  it('calculates everything from the menu', async () => {
    const answer = await place({ items: [{ productId: 'cake', quantity: 1, customization: { size: '2lb' } }, { productId: 'cookie', quantity: 3 }], expectedTotal: 2700 });
    expect(answer).toMatchObject({ subtotal: 2400, deliveryFee: 300, totalAmount: 2700, status: 'placed' });
    expect(saved()[0]).toMatchObject({ userId: 'sara', userPhone: '03001234567', userEmail: 'sara@example.test', advancePaid: 0, totalAmount: 2700 });
    expect(saved()[0].products[0]).toMatchObject({ productName: 'Truffle', productPrice: 1000, discount: 10, sizeMultiplier: 2, customization: { size: '2lb' } });
  });

  it('takes the delivery fee from Settings: nothing for pickup, free only from the amount the owner set', async () => {
    const large = { items: [{ productId: 'cake', quantity: 2, customization: { size: '2lb' } }] };
    expect(await place({ ...large, expectedTotal: 3900 })).toMatchObject({ deliveryFee: 300 }); // never free by itself
    seed({ 'settings/global': { deliveryFee: 250, deliveryFreeAbove: 3000 } });
    expect(await place({ expectedTotal: 2050 })).toMatchObject({ deliveryFee: 250 });
    expect(await place({ fulfillmentType: 'pickup', expectedTotal: 1800 })).toMatchObject({ deliveryFee: 0, totalAmount: 1800 });
    expect(await place({ ...large, expectedTotal: 3600 })).toMatchObject({ deliveryFee: 0 });
  });

  it.each(['gone', 'free', 'deleted'])('refuses the product "%s"', async (productId) => {
    await expect(place({ items: [{ productId, quantity: 1 }], expectedTotal: 250 })).rejects.toThrow(/Out of stock/);
  });

  it.each([
    [{ quantity: 0 }], [{ quantity: -1 }], [{ quantity: 1.5 }], [{ quantity: '2' }], [{ quantity: 1e9 }],
    [{ quantity: 1, customization: { size: '-2lb' } }], [{ quantity: 1, customization: { size: '1e9lb' } }],
    [{ quantity: 1, customization: { designImageUrl: 'javascript:alert(1)' } }],
  ])('refuses the choice %j', async (choice) => {
    await expect(place({ items: [{ productId: 'cake', ...choice }], expectedTotal: 1050 })).rejects.toThrow();
    expect(saved()).toHaveLength(0);
  });

  it.each([
    { items: [] }, { items: 'cake' }, { userName: ' ' }, { userPhone: '12345' }, { deliveryAddress: '' }, { deliveryCity: '' }, { deliveryTime: 'soon' },
    { deliveryDate: '2026-06-15' }, { deliveryDate: '2026-06-30' }, { deliveryDate: 'tomorrow' }, { paymentMethod: 'card' }, { fulfillmentType: 'drone' },
    { key: 'short' }, { userName: 'A'.repeat(101) }, { userName: { a: 1 } },
  ])('refuses %j', async (extra) => {
    await expect(place(extra)).rejects.toThrow();
    expect(saved()).toHaveLength(0);
  });

  it('asks for approval on the same day, using the day in Pakistan', async () => {
    seed({ 'settings/global': { defaultLeadHours: 0 } }); // the bakery allows it
    expect((await place({ deliveryDate: '2026-06-16' })).status).toBe('waiting_for_approval');
    expect((await place({ deliveryDate: '2026-06-17' })).status).toBe('placed');
  });

  it('never copies a menu photo into the order: the admin panel loads all orders again and again', async () => {
    seed({ 'products/cake': { name: 'Truffle', category: 'Cakes', price: 1000, image: `data:image/jpeg;base64,${'A'.repeat(300000)}` } });
    await place({ items: [{ productId: 'cake', quantity: 1, customization: { size: '1lb' } }], expectedTotal: 1300 });
    expect(JSON.stringify(saved()[0]).length).toBeLessThan(3000);
  });
  it('keeps the photo of the customer, also next to a large menu photo', async () => {
    const big = `data:image/jpeg;base64,/9j/${'A'.repeat(499996)}`;
    seed({ 'products/cake': { name: 'Truffle', category: 'Cakes', price: 1000, image: big } });
    await place({ items: [{ productId: 'cake', quantity: 1, customization: { size: '1lb', designImageUrl: big } }], expectedTotal: 1300 });
    expect(saved()[0].products[0]).toMatchObject({ image: null, customization: { designImageUrl: big } });
    const two = { quantity: 1, customization: { size: '1lb', designImageUrl: big } };
    await expect(place({ items: [{ productId: 'cake', ...two }, { productId: 'cake', ...two }], expectedTotal: 2300 })).rejects.toThrow('design photos');
  });
});

describe('who may order', () => {
  it('needs a login, and not a blocked one', async () => {
    await expect(api.placeOrder(order(), {})).rejects.toMatchObject({ code: 'unauthenticated' });
    await expect(place({}, as('blocked'))).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(place({}, as('stranger'))).rejects.toMatchObject({ code: 'permission-denied' });
    expect(saved()).toHaveLength(0);
  });

  it('accepts a guest whose mobile number was checked, with that number', async () => {
    await place({ userPhone: '03009999999' }, as('guest1', WEBSITE, { phone_number: '+923331112222' }));
    expect(saved()[0]).toMatchObject({ userId: 'guest1', userPhone: '03331112222', source: 'website' });
  });

  it('lets the bakery add an order by hand, with its channel and an item that is not on the menu', async () => {
    const items = [{ productId: 'cookie', quantity: 1 }, { name: 'Fondant cake', price: 4000, quantity: 1 }];
    const answer = await place({ channel: 'whatsapp', items, expectedTotal: 4500, bakeryNotes: 'No nuts' }, as('staff', ADMIN_PANEL));
    expect(answer.status).toBe('confirmed');
    expect(saved()[0]).toMatchObject({ source: 'admin', channel: 'whatsapp', userId: 'guest', bakeryNotes: 'No nuts', totalAmount: 4500 });
    expect(saved()[0].products[1]).toMatchObject({ productName: 'Fondant cake', priceByStaff: true });
    expect(listData('notifications')).toHaveLength(0);
    await place({ channel: 'walk_in', userPhone: '', fulfillmentType: 'pickup', expectedTotal: 1800 }, as('staff'));
    await expect(place({ channel: 'phone' }, as('oldStaff'))).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(place({ channel: 'phone', userPhone: '' }, as('staff'))).rejects.toThrow('mobile number');
  });
});

describe('one order for one press', () => {
  it('returns the same order for the same key', async () => {
    const data = order();
    const [first, second] = await Promise.all([api.placeOrder(data, as('sara')), api.placeOrder(data, as('sara'))]);
    const later = await api.placeOrder(data, as('sara'));
    expect(second).toEqual(first);
    expect(later).toEqual(first);
    expect(saved()).toHaveLength(1);
    expect(getData('users/sara').orderCount).toBe(1);
    expect(listData('notifications')).toHaveLength(1);
  });

  it('keeps the same key of two customers apart', async () => {
    seed({ 'users/omar': { name: 'Omar' } });
    const data = order();
    await api.placeOrder(data, as('sara'));
    await api.placeOrder(data, as('omar'));
    expect(saved().map((o) => o.userId).sort()).toEqual(['omar', 'sara']);
  });

  it('gives short numbers without gaps or repeats, shared with custom requests', async () => {
    const a = await place();
    await expect(place({ expectedTotal: 1 })).rejects.toThrow();
    const data = { key: newKey(), category: 'Cakes', dynamicOptions: { Flavor: 'Vanilla' }, deliveryDate: '2026-07-01' };
    const b = await api.requestCustomOrder(data, as('sara', IOS));
    expect(await api.requestCustomOrder(data, as('sara', IOS))).toEqual(b);
    const c = await place({}, as('sara', WEBSITE));
    expect([a, b, c].map((x) => x.orderNumber)).toEqual(['AB-1001', 'AB-1002', 'AB-1003']);
    expect(listData('customOrders')).toHaveLength(1);
  });

  it('writes the first line of the history', async () => {
    const { orderId } = await place();
    expect(getData(`orders/${orderId}/history/created`)).toMatchObject({ action: 'created', to: 'placed', by: 'sara', byName: 'Sara' });
  });

  it('numbers an order of an old app version once', async () => {
    seed({ 'orders/old': { userId: 'sara' } });
    const ref = adminDb.collection('orders').doc('old');
    await api.numberOrder(ref);
    await api.numberOrder(ref);
    expect(getData('orders/old').orderNumber).toBe('AB-1001');
    expect(getData('counters/orders').next).toBe(1002);
  });
});

describe('custom requests', () => {
  const send = (extra, context = as('sara', IOS)) => api.requestCustomOrder({ key: newKey(), category: 'Cakes', dynamicOptions: { Servings: 6 }, deliveryDate: '2026-07-01', ...extra }, context);
  it('saves the source and the customer from the server', async () => {
    await send();
    expect(listData('customOrders')[0]).toMatchObject({ source: 'ios', userId: 'sara', userName: 'Sara', status: 'pending_review', quotePrice: 0, orderDate: '2026-06-16', dynamicOptions: { Servings: '6' } });
  });
  it.each([{ source: 'website' }, { quotePrice: 1 }, { status: 'confirmed' }, { userId: 'other' }, { deliveryDate: '2026-06-01' }, { dynamicOptions: { a: { b: 1 } } }, { dynamicOptions: [] , key: 'x' }])('refuses %j', async (extra) => {
    await expect(send(extra)).rejects.toThrow();
    expect(listData('customOrders')).toHaveLength(0);
  });
});

describe('a guest from the website', () => {
  const guest = as('guest1', WEBSITE, { phone_number: '+923331112222' });

  it('can ask for a custom cake, and the bakery hears about it', async () => {
    const { requestId } = await api.requestCustomOrder({ key: newKey(), userName: 'Nida', category: 'Cakes', dynamicOptions: {}, deliveryDate: '2026-07-01' }, guest);
    expect(getData(`customOrders/${requestId}`)).toMatchObject({ userName: 'Nida', userPhone: '03331112222', source: 'website' });
    expect(listData('notifications')).toMatchObject([{ userId: 'admin', type: 'custom_order', customCakeId: requestId }]);
  });

  it('cannot change the name of an account', async () => {
    const { requestId } = await api.requestCustomOrder({ key: newKey(), userName: 'Someone else', deliveryDate: '2026-07-01', client: { platform: 'website' } }, as('sara', WEBSITE));
    expect(getData(`customOrders/${requestId}`).userName).toBe('Sara');
    expect(listData('notifications')).toMatchObject([{ body: 'Sara has requested a custom order on the website.' }]);
  });
});

describe('tracking with order number and mobile number', () => {
  const track = (orderNumber, phone) => api.trackOrder({ orderNumber, phone });
  beforeEach(() => place());

  it('shows how far the order is, and nothing private', async () => {
    const answer = await track('AB-1001', '+92 300 1234567');
    expect(answer).toEqual({
      orderNumber: 'AB-1001', isCustomRequest: false, status: 'placed', fulfillmentType: 'delivery', deliveryDate: '2026-06-18', deliveryTime: '5 PM',
      totalAmount: 2100, advancePaid: 0, refunded: 0, advanceRequired: 0, depositReported: false, items: [{ name: 'Truffle', quantity: 1, size: '2lb' }],
    });
    for (const typed of ['ab 1001', '#AB-1001', ' 1001 ']) expect((await track(typed, '0300-1234567')).orderNumber).toBe('AB-1001');
  });

  it('finds a custom request with its price', async () => {
    seed({ 'customOrders/r': { orderNumber: 'AB-1050', userPhone: '0300-1234567', status: 'quote_sent', quotePrice: 4000, category: 'Wedding' } });
    expect(await track('AB-1050', '03001234567')).toMatchObject({ isCustomRequest: true, status: 'quote_sent', totalAmount: 4000 });
  });

  it('gives the same answer for a wrong order number and a wrong mobile number', async () => {
    const wrongPhone = await track('AB-1001', '03009999999').catch((error) => error);
    const wrongNumber = await track('AB-9999', '03001234567').catch((error) => error);
    expect(wrongPhone).toMatchObject({ code: 'not-found' });
    expect([wrongNumber.code, wrongNumber.message]).toEqual([wrongPhone.code, wrongPhone.message]);
  });

  it('never matches an order without a mobile number', async () => {
    seed({ 'orders/w': { orderNumber: 'AB-1060', userPhone: '' } });
    await expect(track('AB-1060', '')).rejects.toMatchObject({ code: 'invalid-argument' });
    await expect(track('AB-1060', '03001234567')).rejects.toMatchObject({ code: 'not-found' });
  });

  it('stops guessing the mobile number of one order, then helps again after an hour', async () => {
    for (let i = 0; i < 10; i += 1) await expect(track('AB-1001', `0300999990${i}`)).rejects.toMatchObject({ code: 'not-found' });
    await expect(track('AB-1001', '03009999911')).rejects.toMatchObject({ code: 'resource-exhausted' });
    await expect(track('AB-1001', '03001234567')).rejects.toMatchObject({ code: 'resource-exhausted' });
    const later = ordersModule.createOrderApi({ db: adminDb, FieldValue, HttpsError, clock: () => new Date(NOW.getTime() + 3700000) });
    expect((await later.trackOrder({ orderNumber: 'AB-1001', phone: '03001234567' })).status).toBe('placed');
  });

  it('stops trying all order numbers with one mobile number', async () => {
    for (let i = 0; i < 10; i += 1) await expect(track(`AB-20${i}0`, '03001234567')).rejects.toMatchObject({ code: 'not-found' });
    await expect(track('AB-1001', '03001234567')).rejects.toMatchObject({ code: 'resource-exhausted' });
    expect(JSON.stringify([...listData('trackingLimits')])).not.toContain('0300');
  });
});
