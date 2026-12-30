// Areas, time slots, preparation time, map links and anonymous counts are decided by the server
import { beforeEach, describe, expect, it } from 'vitest';
import * as shared from '../../customer-app/src/utils/delivery.js';
import delivery from '../../functions/delivery.js';
import ordersModule from '../../functions/orders.js';
import visitsModule from '../../functions/visits.js';
import { adminDb, FieldValue, HttpsError } from '../fakes/functions.js';
import { getData, listData, resetFake, seed } from '../fakes/store.js';

let now;
const tools = { db: adminDb, FieldValue, HttpsError, clock: () => now };
let api;
const visits = visitsModule.createVisitApi(tools);
const SETTINGS = {
  defaultLeadHours: 0, // these tests are about something else; booking.test.js has the preparation times
  deliveryZones: [{ name: 'Saddar', fee: 100, freeAbove: 2000 }, { name: 'Bahria Town', fee: 400, freeAbove: 0 }],
  deliverySlots: [{ from: '16:00', to: '19:00', limit: 0 }, { from: '10:00', to: '13:00', limit: 2 }],
};
let counter = 0;
const as = (uid) => ({ auth: { uid, token: {} } });
const order = (extra = {}) => ({
  key: `delivery-test-key-${counter += 1}`, userName: 'Sara', userPhone: `0300-12345${String(counter).padStart(2, '0')}`, fulfillmentType: 'delivery',
  deliveryAddress: 'House 1', deliveryCity: 'Rawalpindi', deliveryArea: 'Saddar', deliveryDate: '2026-06-18', slot: '10:00-13:00', paymentMethod: 'cod',
  items: [{ productId: 'cookie', quantity: 5 }], expectedTotal: 1100, ...extra,
});
const place = (extra, uid = 'sara') => api.placeOrder(order(extra), as(uid));
const reason = (value) => ({ details: { reason: value } });
const start = (settings = SETTINGS) => seed({ 'settings/global': settings });

beforeEach(() => {
  now = new Date('2026-06-16T04:00:00Z'); // 9 in the morning in Pakistan
  resetFake();
  api = ordersModule.createOrderApi(tools);
  seed({
    'users/sara': { name: 'Sara' }, 'users/ali': { name: 'Ali' }, 'users/staff': { name: 'Sam', role: 'staff' },
    'products/cookie': { name: 'Cookie', category: 'Cookies', price: 200, eggless: true },
    'products/tower': { name: 'Tower', category: 'Cookies', price: 1000, leadHours: 48 },
  });
  start();
});

describe('delivery areas', () => {
  it('charges the fee of the area, free from its own amount', async () => {
    await place();
    await place({ items: [{ productId: 'cookie', quantity: 10 }], expectedTotal: 2000 });
    expect(listData('orders')).toMatchObject([{ deliveryArea: 'Saddar', deliveryFee: 100, totalAmount: 1100 }, { deliveryFee: 0, totalAmount: 2000 }]);
  });
  it('never makes an area free that has no amount for it', async () => {
    await place({ deliveryArea: 'Bahria Town', items: [{ productId: 'cookie', quantity: 50 }], expectedTotal: 10400 });
    expect(listData('orders')[0].deliveryFee).toBe(400);
  });
  it('refuses the price of a nearer area', async () => {
    await expect(place({ deliveryArea: 'Bahria Town' })).rejects.toMatchObject({ details: { reason: 'price-changed', totalAmount: 1400 } });
  });
  it.each([undefined, '', 'Karachi'])('refuses the area %s', async (deliveryArea) => {
    await expect(place({ deliveryArea })).rejects.toMatchObject(reason('choose-area'));
  });
  it('needs no area for pickup, and takes the one price while there is no list', async () => {
    await place({ fulfillmentType: 'pickup', deliveryArea: undefined, expectedTotal: 1000 });
    start({});
    await place({ deliveryArea: undefined, slot: undefined, deliveryTime: '5 PM', expectedTotal: 1300 });
    expect(listData('orders').map((item) => item.deliveryFee)).toEqual([0, 300]);
  });
  it('lets the bakery send an order outside its areas for the usual price', async () => {
    await place({ channel: 'phone', deliveryArea: undefined, slot: undefined, deliveryTime: '11 AM', expectedTotal: 1300 }, 'staff');
    expect(listData('orders')[0].deliveryFee).toBe(300);
  });
});

describe('time slots', () => {
  it('writes the time of the slot, whatever the phone says', async () => {
    await place({ deliveryTime: '3 AM' });
    expect(listData('orders')[0]).toMatchObject({ slot: '10:00-13:00', deliveryTime: '10:00 AM - 1:00 PM' });
  });
  it('is full after two orders, on that day only, and a cancelled order gives its place back', async () => {
    const { orderId } = await place();
    await place();
    await expect(place({}, 'ali')).rejects.toMatchObject(reason('slot-full'));
    await place({ deliveryDate: '2026-06-19' }, 'ali');
    seed({ [`orders/${orderId}`]: { ...getData(`orders/${orderId}`), status: 'cancelled' } });
    await place({}, 'ali');
  });
  it('gives the last place to one of two customers', async () => {
    await place();
    const answers = await Promise.allSettled([place({}, 'sara'), place({}, 'ali')]);
    expect(answers.map((answer) => answer.status).sort()).toEqual(['fulfilled', 'rejected']);
  });
  it('refuses an unknown slot and one that has begun', async () => {
    await expect(place({ slot: '01:00-02:00' })).rejects.toMatchObject(reason('choose-slot'));
    await expect(place({ slot: undefined, deliveryTime: '5 PM' })).rejects.toMatchObject(reason('choose-slot'));
    now = new Date('2026-06-16T06:00:00Z'); // 11 o'clock
    await expect(place({ deliveryDate: '2026-06-16' })).rejects.toMatchObject(reason('choose-slot'));
    await place({ deliveryDate: '2026-06-16', slot: '16:00-19:00' });
  });
  it('lets the bakery put one more order into a full slot', async () => {
    await place(); await place();
    await place({ channel: 'whatsapp' }, 'staff');
    expect(listData('orders')).toHaveLength(3);
  });
  it('tells which slots are full, but not how many orders there are', async () => {
    await place();
    expect(await api.fullSlots({ date: '2026-06-18' })).toEqual({ full: [] });
    await place();
    now = new Date(now.getTime() + 31000);
    expect(await api.fullSlots({ date: '2026-06-18' })).toEqual({ full: ['10:00-13:00'] });
    await expect(api.fullSlots({ date: '2027-06-18' })).rejects.toThrow('too far');
  });
});

describe('a typed time, when there are no slots', () => {
  const HOURS = { defaultLeadHours: 0, openTime: '09:00', closeTime: '21:00' };
  const at = (deliveryTime, extra = {}, uid = 'sara') => place({ fulfillmentType: 'pickup', deliveryArea: undefined, slot: undefined, deliveryTime, expectedTotal: 1000, ...extra }, uid);
  beforeEach(() => start(HOURS));

  it.each(['3 AM', '11:30 PM', '22:00', '12 AM', '8:59 AM'])('refuses %s, when the bakery is closed', async (time) => {
    await expect(at(time)).rejects.toMatchObject({ message: expect.stringContaining('open from 9:00 AM to 9:00 PM'), ...reason('choose-slot') });
  });
  it.each(['9 AM', '9:00 PM', '5 baje', '10', '12', '10:00 AM - 11:00 AM', '8:00 PM - 9:00 PM', 'raat 8 baje'])('takes %s', async (time) => {
    expect((await at(time)).orderNumber).toBe('AB-1001');
  });
  it('refuses a time that is over today, but not the same time tomorrow', async () => {
    now = new Date('2026-06-16T12:00:00Z'); // 5 in the afternoon
    await expect(at('2 PM', { deliveryDate: '2026-06-16' })).rejects.toMatchObject({ message: expect.stringContaining('has passed'), ...reason('choose-slot') });
    await expect(at('4', { deliveryDate: '2026-06-16' })).rejects.toMatchObject(reason('choose-slot'));
    await at('2 PM', { deliveryDate: '2026-06-17' });
    await at('8', { deliveryDate: '2026-06-16' }); // 8 in the evening
  });
  it('knows a bakery that is open past midnight', async () => {
    start({ openTime: '16:00', closeTime: '02:00' });
    await at('1 AM');
    await at('11 PM');
    await expect(at('10 AM')).rejects.toMatchObject(reason('choose-slot'));
  });
  it('leaves everything open while no hours are saved, and to the bakery itself', async () => {
    await at('3 AM', { channel: 'phone' }, 'staff');
    start({});
    await at('3 AM');
    expect(listData('orders')).toHaveLength(2);
  });
});

describe('the last minute of a month in Pakistan', () => {
  const at = (deliveryDate, deliveryTime = '11 PM') => place({ fulfillmentType: 'pickup', deliveryArea: undefined, slot: undefined, deliveryDate, deliveryTime, expectedTotal: 1000 });
  beforeEach(() => start({ defaultLeadHours: 0 }));

  it('is still the old day at 23:59 and the new year one minute later', async () => {
    now = new Date('2026-12-31T18:58:00Z'); // 23:58, still 2026
    await at('2026-12-31', '11:59 PM');
    now = new Date('2026-12-31T19:01:00Z'); // 00:01 on 1 January, while UTC is still in December
    await expect(at('2026-12-31')).rejects.toThrow('The selected date has passed');
    await at('2027-01-01');
    await at('2027-01-08');
    await expect(at('2027-01-09')).rejects.toThrow('too far away');
    expect(listData('orders').map((item) => item.status)).toEqual(['waiting_for_approval', 'waiting_for_approval', 'placed']);
  });
  it('knows leap years', async () => {
    now = new Date('2028-02-28T19:30:00Z'); // 00:30 on 29 February 2028
    await at('2028-02-29');
    await at('2028-03-01');
    await expect(at('2028-02-28')).rejects.toThrow('has passed');
    now = new Date('2027-02-28T19:30:00Z');
    await expect(at('2027-02-29')).rejects.toThrow();
  });
});

describe('preparation time', () => {
  const tower = { items: [{ productId: 'tower', quantity: 1 }], expectedTotal: 1100 };
  it('refuses a product that needs two days for tomorrow', async () => {
    await expect(place({ ...tower, deliveryDate: '2026-06-17' })).rejects.toMatchObject({ ...reason('too-soon'), message: 'This order needs 48 hours. The earliest time is Thursday, 18 June, 9:00 AM.' });
    await place(tower); // 10 o'clock on the 18th is 49 hours away
  });
  it('checks a typed time too when there are no slots', async () => {
    start({});
    const typed = { ...tower, slot: undefined, deliveryArea: undefined, expectedTotal: 1300 };
    await expect(place({ ...typed, deliveryTime: '8:30 am' })).rejects.toMatchObject(reason('too-soon'));
    await place({ ...typed, deliveryTime: '9:30 am' });
  });
  it('gives a cake with the customer\'s own picture 24 hours, or what the owner has set', async () => {
    const photo = { items: [{ productId: 'cookie', quantity: 5, customization: { designImageUrl: 'data:image/png;base64,iVBORw0KGgo=' } }], deliveryDate: '2026-06-16', slot: '16:00-19:00' };
    await expect(place(photo)).rejects.toMatchObject(reason('too-soon'));
    start({ ...SETTINGS, customLeadHours: 48 });
    await expect(place({ ...photo, deliveryDate: '2026-06-17' })).rejects.toMatchObject({ details: { hours: 48 } });
    await place({ ...photo, deliveryDate: '2026-06-18' });
  });
  it('checks custom requests by their day', async () => {
    const request = (deliveryDate) => api.requestCustomOrder({ key: `request-test-key-${counter += 1}`, category: 'Cakes', deliveryDate }, as('sara'));
    await expect(request('2026-06-16')).rejects.toMatchObject(reason('too-soon'));
    await request('2026-06-17');
  });
  it('leaves the decision to the bakery for orders it types in', async () => {
    await place({ ...tower, channel: 'phone', deliveryDate: '2026-06-16' }, 'staff');
  });
});

describe('address, consent and kitchen', () => {
  it('saves landmark and pin, and takes the link out of a shared text', async () => {
    await place({ landmark: 'Next to the mosque', mapLink: 'My house https://maps.app.goo.gl/AbC-123 see you', whatsappUpdates: true });
    expect(listData('orders')[0]).toMatchObject({ landmark: 'Next to the mosque', mapLink: 'https://maps.app.goo.gl/AbC-123', whatsappUpdates: true });
    expect(listData('orders')[0].products[0].eggless).toBe(true);
  });
  it.each(['https://evil.example/maps', 'http://maps.google.com/?q=1,2', 'javascript:alert(1)', 'https://google.com.evil.example/maps/x', 'https://www.google.com/url?q=https://evil.example'])('refuses the link %s', async (mapLink) => {
    await expect(place({ mapLink })).rejects.toThrow('Google Maps');
  });
  it('writes a yes to WhatsApp messages only when the customer said it', async () => {
    await place(); await place({ whatsappUpdates: 'true' }); await place({ whatsappUpdates: false, slot: '16:00-19:00' });
    expect(listData('orders').some((item) => 'whatsappUpdates' in item)).toBe(false);
  });
});

describe('the same rules on the phone and on the server', () => {
  it('gives the same answers', () => {
    const settings = [{}, undefined, SETTINGS, { deliveryZones: [{ name: ' X ', fee: '99.6' }, { fee: 3 }, null], deliverySlots: [{ from: '9', to: '10:00' }, null, { from: '09:00', to: '08:00' }], customLeadHours: 0 }, { customLeadHours: '' }, { customLeadHours: 999 },
      { defaultLeadHours: 5, weddingLeadHours: '', orderDays: 10, eventDays: 500, closedDates: [{ date: '2026-06-17', reason: ' Eid ' }, null], maxOrdersPerDay: '7' }];
    const carts = [[], [{ product: { leadHours: 48 } }], [{ product: { category: 'Wedding Cakes' } }], [{ product: { category: 'Custom' } }, {}], [{ product: { category: 'Cakes', occasion: 'Birthday' } }], [{ product: { category: 'Cakes', occasions: ['Eid'], occasion: '' } }], [{ product: { category: 'Cakes', occasions: [], occasion: 'Old' } }], [{ product: { category: 'Cookies', occasions: ['Eid'] } }], [{ custom: true }]];
    for (const one of settings) {
      expect(shared.areasOf(one)).toEqual(delivery.areasOf(one));
      expect(shared.slotsOf(one)).toEqual(delivery.slotsOf(one));
      expect(shared.customLead(one)).toBe(delivery.customLead(one));
      expect(shared.dayLimit(one)).toBe(delivery.dayLimit(one));
      for (const day of ['2026-06-16', '2026-06-17']) expect(shared.closedOn(one, day)).toEqual(delivery.closedOn(one, day));
      for (const cart of carts) for (const rule of ['hoursNeeded', 'daysAhead']) expect(shared[rule](one, cart)).toBe(delivery[rule](one, cart));
      for (const area of ['Saddar', 'Bahria Town', 'X', '']) for (const sum of [0, 1999, 2000, 3000]) for (const type of ['delivery', 'pickup']) expect(shared.feeFor(one, sum, type, area)).toBe(delivery.feeFor(one, sum, type, area));
    }
    expect(delivery.customLead({})).toBe(24);
    expect(delivery.customLead({ customLeadHours: 0 })).toBe(24);
    expect(shared.USUAL).toEqual(delivery.USUAL);
    for (const [text, time] of [['05:30 PM', '17:30'], ['5', '17:00'], ['12 am', '00:00'], ['12:15 pm', '12:15'], ['17:45', '17:45'], ['10:00 AM - 1:00 PM', '10:00'], ['99', '23:59'], ['', '23:59']]) {
      expect(delivery.readTime(text)).toBe(time);
      expect(shared.readTime(text)).toBe(time);
    }
    for (const hours of [{}, undefined, { openTime: '09:30', closeTime: '21:00' }, { openTime: '16:00', closeTime: '02:00' }]) {
      for (const text of ['9', '9:30 AM', '3 AM', '5 baje', '23:00', '12', '1 am', '99', 'raat 11 baje']) for (const day of ['2026-06-16', '2026-06-17']) {
        expect(shared.typedTimeProblem(hours, day, text, now), text).toBe(delivery.typedTimeProblem(hours, day, text, now));
      }
    }
    expect(shared.earliestText(48, now)).toBe(delivery.earliestText(48, now));
    for (const link of ['https://www.google.com/maps?q=33.6,73.04', 'https://goo.gl/maps/abc', 'https://maps.google.com/?q=33,73', 'https://www.google.com/maps/place/X/@33.6,73.0,17z']) {
      expect(delivery.readMapLink(link)).toBe(link);
      expect(shared.readMapLink(link)).toBe(link);
    }
  });
});

describe('anonymous counts', () => {
  it('raises only numbers of the day', async () => {
    await visits.countStep({ step: 'visit', platform: 'website', place: 'instagram' });
    await visits.countStep({ step: 'visit', platform: 'website' });
    await visits.countStep({ step: 'cart', platform: 'android' });
    expect(getData('visitCounts/2026-06-16')).toEqual({ total: 3, website_visit: 2, instagram_visit: 1, direct_visit: 1, android_cart: 1, direct_cart: 1 });
  });
  it.each([{}, null, { step: 'visit' }, { step: 'visit', platform: 'admin' }, { step: 'pay', platform: 'ios' }, { step: 'visit', platform: 'ios', phone: '0300' }, { step: 'visit', platform: 'ios', place: 'my text' }])('refuses %j', async (data) => {
    await expect(visits.countStep(data)).rejects.toThrow('could not be counted');
  });
  it('stops counting when somebody plays with it', async () => {
    seed({ 'visitCounts/2026-06-16': { total: 200000 } });
    expect(await visits.countStep({ step: 'visit', platform: 'ios' })).toEqual({ counted: false });
  });
});
