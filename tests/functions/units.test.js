// What a price is for: the same answer on the server, in the app, on the website and in the admin panel
import { beforeEach, describe, expect, it } from 'vitest';
import ordersModule from '../../functions/orders.js';
import totals from '../../functions/orderTotals.js';
import { linePerUnit, packOf, perUnit, soldByWeight, tierUnit, unitOf } from '../../customer-app/src/utils/units.js';
import { photoSource } from '../../customer-app/src/utils/productPhoto.js';
import { customerLink } from '../../src/utils/whatsapp.js';
import { adminDb, FieldValue, HttpsError } from '../fakes/functions.js';
import { listData, resetFake, seed } from '../fakes/store.js';

const PRODUCTS = [
  { category: 'Vanilla Cake' }, { category: 'cup cake' }, { category: 'Cookies' }, {}, { category: 'Vanilla Cake', priceUnit: 'piece' }, { category: 'Cookies', priceUnit: 'lb' },
  { category: 'Cupcakes', priceUnit: 'box', unitCount: 6 }, { category: 'Donuts', priceUnit: 'dozen' }, { category: 'Baby Cake', priceUnit: 'kilo' },
];

it('the server and the shops agree on the unit', () => {
  for (const product of PRODUCTS) {
    expect(totals.unitOf(product)).toBe(unitOf(product));
    expect(totals.soldByWeight(product)).toBe(soldByWeight(product));
  }
});

it('puts the unit into words', () => {
  expect(PRODUCTS.map(perUnit)).toEqual(['per lb', 'per piece', 'per piece', 'per piece', 'per piece', 'per lb', 'per box of 6', 'per dozen', 'per lb']);
  expect(packOf({ priceUnit: 'box', unitCount: 6 })).toBe('box of 6');
  expect(packOf({ priceUnit: 'piece' })).toBe('');
  expect(['Marble Cake', 'Per Pound Cake', '1 pound', '2 Pound Cake', '3 lbs'].map(tierUnit)).toEqual(['per lb', 'per lb', 'per lb', 'for 2 lb', 'for 3 lb']);
});

it('claims nothing about older orders and agreed prices', () => {
  expect(linePerUnit({ isCake: true })).toBe('per lb');
  expect(linePerUnit({ isCake: false })).toBe('');
});

describe('an order', () => {
  const api = ordersModule.createOrderApi({ db: adminDb, FieldValue, HttpsError, clock: () => new Date('2026-06-15T20:30:00Z') });
  const place = (item, expectedTotal) => api.placeOrder({
    key: 'unit-test-key-number-1', userName: 'Sara', userPhone: '03001234567', fulfillmentType: 'pickup', deliveryDate: '2026-06-18', deliveryTime: '5 PM', paymentMethod: 'cod', items: [item], expectedTotal,
  }, { auth: { uid: 'sara', token: { email: 'sara@example.test' } } });
  beforeEach(() => {
    resetFake();
    seed({
      'users/sara': { name: 'Sara' },
      'products/box': { name: 'Caramel Cupcakes', category: 'Cupcakes', price: 1500, priceUnit: 'box', unitCount: 6 },
      'products/whole': { name: 'Bento', category: 'Baby Cake', price: 900, priceUnit: 'piece' },
    });
  });

  it('keeps what the price was for, and tells the customer', async () => {
    await place({ productId: 'box', quantity: 2 }, 3000);
    const [order] = listData('orders');
    expect(order).toMatchObject({ totalAmount: 3000, products: [{ priceUnit: 'box', unitCount: 6, isCake: false }] });
    const message = decodeURIComponent(customerLink({ ...order, whatsappUpdates: true }));
    expect(message).toContain('2 x Caramel Cupcakes (PKR 1,500 per box of 6)');
    const reduced = { ...order, whatsappUpdates: true, products: [{ ...order.products[0], discount: 10 }] };
    expect(decodeURIComponent(customerLink(reduced))).toContain('PKR 1,350 per box of 6');
  });

  it('does not multiply a whole cake by a weight, whatever the browser says', async () => {
    await place({ productId: 'whole', quantity: 1, customization: { size: '5lb', message: 'Hi' } }, 900);
    expect(listData('orders')[0]).toMatchObject({ totalAmount: 900, products: [{ priceUnit: 'piece' }] });
  });
});

it('the app shows only saved photos, never the computer pictures it once came with', () => {
  expect(photoSource('data:image/png;base64,AAAA')).toEqual({ uri: 'data:image/png;base64,AAAA' });
  for (const image of ['/images/pink_donut.png', 'royal_wedding_cake', '', undefined]) expect(photoSource(image)).toBeNull();
});
