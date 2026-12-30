import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import orderTotals from '../../functions/orderTotals.js';
import push from '../../functions/push.js';
import { feeFor } from '../../customer-app/src/utils/delivery.js';
import { oneFee } from '../../customer-app/src/utils/pricing.js';
import { OWNER_PATHS } from '../../src/context/access.js';

const { checkTotal } = orderTotals;
const root = path.resolve(import.meta.dirname, '../..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

describe('order total check', () => {
  const products = { cake: { price: 1000, discount: 10, category: 'Cakes' }, cup: { price: 100, category: 'cup cake' } };
  const cake = { productId: 'cake', quantity: 1, sizeMultiplier: 2, customization: { size: '2lb' } };

  it('accepts correct totals', () => {
    expect(checkTotal({ products: [cake], totalAmount: 2100 }, products).matches).toBe(true);
    expect(checkTotal({ products: [cake], totalAmount: 1800, fulfillmentType: 'pickup' }, products).matches).toBe(true);
    expect(checkTotal({ products: [{ ...cake, customization: { size: '4lb' } }], totalAmount: 3900 }, products).matches).toBe(true);
    expect(checkTotal({ products: [{ productId: 'cup', quantity: 3, customization: { size: '1pc' } }], totalAmount: 600 }, products).matches).toBe(true);
  });

  it('finds changed totals, weights and unknown products', () => {
    expect(checkTotal({ products: [cake], totalAmount: 1 }, products)).toEqual({ matches: false, expectedTotal: 2100 });
    expect(checkTotal({ products: [{ ...cake, sizeMultiplier: 0.1 }], totalAmount: 240 }, products).matches).toBe(false);
    expect(checkTotal({ products: [{ productId: 'gone', quantity: 1 }], totalAmount: 150 }, products).matches).toBe(false);
    expect(checkTotal({ products: [{ ...cake, quantity: -1 }], totalAmount: 0 }, products).matches).toBe(false);
  });

  it('uses the same delivery fee as the app and the website', () => {
    for (const settings of [undefined, {}, { deliveryFee: 0 }, { deliveryFee: '250' }, { deliveryFee: null, deliveryFreeAbove: 3000 }, { deliveryFee: 'x', deliveryFreeAbove: -5 }]) {
      expect(orderTotals.oneFee(settings)).toEqual(oneFee(settings));
      for (const sum of [1, 2999, 3000]) for (const type of ['pickup', 'delivery']) expect(orderTotals.deliveryFeeFor(sum, type, settings)).toBe(feeFor(settings, sum, type));
    }
    expect(oneFee({})).toEqual({ fee: 300, freeAbove: 0 });
    expect(checkTotal({ products: [cake], totalAmount: 1900 }, products, { deliveryFee: 100 }).matches).toBe(true);
  });
});

describe('push messages', () => {
  it('skips bad tokens and sends to each phone once', () => {
    const messages = push.buildPushMessages({ title: 'T', body: 'B', type: 'order', orderId: 'o1' }, ['ExponentPushToken[a]', 'ExponentPushToken[a]', null, undefined, 'x', 5]);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({ to: 'ExponentPushToken[a]', data: { type: 'order', orderId: 'o1' } });
  });

  it('keeps offers and orders in separate channels', () => {
    const [offer] = push.buildPushMessages({ title: 'Sale' }, ['ExponentPushToken[a]']);
    const [quote] = push.buildPushMessages({ title: 'Q', type: 'chat' }, ['ExponentPushToken[a]']);
    expect([offer.channelId, quote.channelId]).toEqual(['offers', 'default']);
  });
  it('has one trigger that sends pushes', () => {
    const source = read('functions/index.js');
    expect(source.match(/await sendExpoPushMessages\(/g)).toHaveLength(1);
  });
});

// The rules themselves can only be run in the Firebase emulator (needs Java);
// this checks that no collection used by the apps has been forgotten.
describe('firestore.rules', () => {
  const files = (dir) => fs.readdirSync(path.join(root, dir), { recursive: true }).filter(f => /\.jsx?$/.test(f)).map(f => path.join(dir, f));

  it('covers every collection used in the code', () => {
    const rules = read('firestore.rules');
    const used = new Set();
    for (const file of [...files('src'), ...files('customer-app/src')]) {
      for (const [, name] of read(file).matchAll(/(?:collection|doc)\(\s*db,\s*['`"](\w+)/g)) used.add(name);
    }
    expect(used.size).toBeGreaterThan(10);
    expect([...used].filter(name => !rules.includes(`match /${name}/{`))).toEqual([]);
  });

  it('has balanced brackets', () => {
    const rules = read('firestore.rules');
    for (const [a, b] of ['{}', '()', '[]']) expect(rules.split(a).length).toBe(rules.split(b).length);
  });

  it('protects every owner page in the panel', () => {
    const app = read('src/App.jsx');
    for (const page of OWNER_PATHS) expect(app).toContain(`path="${page.slice(1)}" element={ownerPage(`);
  });
});
