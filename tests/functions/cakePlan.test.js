// Guests > pounds > tiers > estimate: one calculation for website, admin panel and server
import { beforeEach, describe, expect, it } from 'vitest';
import * as shared from '../../customer-app/src/utils/cakePlan.js';
import plan from '../../functions/cakePlan.js';
import ordersModule from '../../functions/orders.js';
import { adminDb, FieldValue, HttpsError } from '../fakes/functions.js';
import { getData, listData, resetFake, seed } from '../fakes/store.js';

const RATES = { showEstimate: true, customPricingTiers: [{ name: 'Cream', price: 1000 }, { name: 'Fondant', price: 1500 }, { name: '2 Pound Cake', price: 2600 }] };

describe.each([['website and admin', shared], ['server', plan]])('the calculator of the %s', (_name, { planCake, estimateFor, finishesOf, servingsOf }) => {
  it.each([[1, 1, 1], [9, 2, 1], [17, 3.5, 1], [35, 7, 2], [200, 40, 4]])('%i guests need %f lb in %i tiers', (guests, pounds, tiers) => {
    const cake = planCake({}, { guests });
    expect(cake).toMatchObject({ pounds, tiers, enough: true, stands: true });
    expect(cake.serves.to).toBeGreaterThanOrEqual(guests);
  });
  it('leaves no number of guests out', () => {
    for (let guests = 1; guests <= 300; guests += 1) {
      const { pounds, serves } = planCake({}, { guests });
      expect(serves.from <= guests && guests <= serves.to || pounds === 1, `${guests} guests`).toBe(true);
    }
  });
  it('follows Settings', () => {
    expect(planCake({ servingsFrom: 10, servingsTo: 10, tierPounds: [2, 3, 4] }, { guests: 35 })).toMatchObject({ pounds: 3.5, tiers: 3 });
    expect(servingsOf({ servingsFrom: 'x', servingsTo: 2 })).toEqual({ from: 4, to: 4 });
    expect(planCake({ tierPounds: [9, 3, 1] }, { guests: 35 }).tiers).toBe(2); // nonsense: the usual weights
  });
  it('more tiers need more cake, and what the customer chose wins', () => {
    expect(planCake({}, { guests: 9, tiers: 3 })).toMatchObject({ pounds: 12, tiers: 3, suggestedTiers: 1 });
    expect(planCake({}, { guests: 35, pounds: 3, tiers: 3 })).toMatchObject({ pounds: 3, tiers: 3, enough: false, stands: false });
  });
  it('says nothing about money until the owner has confirmed the prices', () => {
    expect(estimateFor({ ...RATES, showEstimate: false }, { pounds: 5, tiers: 1 })).toBeNull();
    expect(estimateFor({ showEstimate: true }, { pounds: 5, tiers: 1 })).toBeNull();
  });
  it('counts with the saved prices, never with the price of a whole cake', () => {
    expect(finishesOf(RATES).map(({ name }) => name)).toEqual(['Cream', 'Fondant']);
    expect(estimateFor(RATES, { pounds: 7, tiers: 2 })).toEqual({ low: 7000, high: 10500 });
    expect(estimateFor({ ...RATES, extraTierPrice: 500 }, { pounds: 7, tiers: 3, finish: 'Fondant' })).toEqual({ low: 11500, high: 11500 });
  });
});
it('both files give the same answers', () => {
  expect(plan.USUAL_PLAN).toEqual(shared.USUAL_PLAN);
  for (const settings of [{}, RATES, { ...RATES, servingsFrom: 5, servingsTo: 9, extraTierPrice: 700, tierPounds: [3, 6, 9] }]) {
    for (let guests = 1; guests < 260; guests += 7) {
      for (const tiers of [null, 1, 4]) {
        const cake = shared.planCake(settings, { guests, tiers });
        expect(plan.planCake(settings, { guests, tiers })).toEqual(cake);
        expect(plan.estimateFor(settings, cake)).toEqual(shared.estimateFor(settings, cake));
      }
    }
  }
});

describe('a request from the steps of the website', () => {
  let api; let counter = 0;
  const PICTURE = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8]).toString('base64')}`;
  const FULL = {
    category: 'Custom Cake', occasion: 'Birthday', guests: 35, pounds: 7, tiers: 2, finish: 'Fondant', deliveryDate: '2026-06-20', deliveryTime: '5:00 PM',
    fulfillmentType: 'delivery', venue: 'Example Hall', deliveryAddress: 'House 1', landmark: 'Near the park', designImageUrl: PICTURE, moreImages: [PICTURE], dynamicOptions: { Filling: 'Cream', Tiers: '9' },
  };
  const send = async (extra) => getData(`customOrders/${(await api.requestCustomOrder({ key: `cake-plan-test-key-${counter += 1}`, ...FULL, ...extra }, { auth: { uid: 'sara', token: {} } })).requestId}`);
  beforeEach(() => {
    resetFake();
    api = ordersModule.createOrderApi({ db: adminDb, FieldValue, HttpsError, clock: () => new Date('2026-06-16T04:00:00Z') });
    seed({ 'users/sara': { name: 'Sara', phone: '03001234567' }, 'settings/global': { ...RATES, deliveryFee: 300, freeDeliveryAbove: 0, openTime: '09:00', closeTime: '21:00' } });
  });
  it('is saved with the estimate of the server', async () => {
    const saved = await send();
    expect(saved).toMatchObject({ guests: 35, venue: 'Example Hall', deliveryAddress: 'House 1', landmark: 'Near the park', deliveryTime: '5:00 PM', fulfillmentType: 'delivery', quotePrice: 0, status: 'pending_review', moreImages: [PICTURE], estimate: { low: 10500, high: 10500, deliveryFee: 300 } });
    expect(saved.dynamicOptions).toEqual({ Occasion: 'Birthday', 'Number of Servings': '35 people', 'Pound/Weight': '7 lb', Tiers: '2', 'Cream/Frosting': 'Fondant', Filling: 'Cream' });
  });
  it('without address when it is collected', async () => {
    const saved = await send({ fulfillmentType: 'pickup' });
    expect(saved.deliveryAddress).toBeUndefined();
    expect(saved.estimate.deliveryFee).toBe(0);
  });
  it.each([
    [{ estimate: { low: 1 } }, 'may not be sent'], [{ guests: 0 }, 'number of guests'], [{ guests: 2.5 }, 'number of guests'], [{ guests: '9' }, 'number of guests'], [{ guests: 5000 }, 'number of guests'], [{ pounds: 501 }, 'weight'], [{ tiers: 5 }, 'tiers'],
    [{ fulfillmentType: 'drone' }, 'delivery or pickup'], [{ deliveryAddress: ' ' }, 'Address'], [{ deliveryTime: '11:00 PM' }, 'We are open'], [{ finish: 'Gold' }, 'not offered'],
    [{ moreImages: [PICTURE, PICTURE, PICTURE] }, 'at most 3'], [{ moreImages: ['data:text/html;base64,AAAA'] }, 'JPG, PNG or WebP'], [{ occasion: 'x'.repeat(61) }, 'Occasion'],
  ])('refuses %j', async (extra, words) => {
    await expect(send(extra)).rejects.toThrow(words);
    expect(listData('customOrders')).toHaveLength(0);
  });
  it('a wedding needs three days, whatever the cake is called; the hour counts too', async () => {
    const soon = { details: { reason: 'too-soon' } };
    await expect(send({ occasion: 'Wedding', deliveryDate: '2026-06-18' })).rejects.toMatchObject(soon);
    await expect(send({ deliveryDate: '2026-06-17', deliveryTime: '9:00 AM' })).resolves.toBeTruthy(); // exactly 24 hours
    seed({ 'settings/global': { customLeadHours: 30 } });
    await expect(send({ finish: '', deliveryDate: '2026-06-17', deliveryTime: '9:00 AM' })).rejects.toMatchObject(soon);
  });
});
