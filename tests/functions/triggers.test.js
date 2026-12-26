// Runs the real functions/index.js with a pretend Firebase and a pretend push service
import Module, { createRequire } from 'node:module';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const docs = {};
const collection = (name) => ({
  get: async () => ({ docs: Object.entries(docs[name] || {}).map(([id, data]) => ({ id, data: () => data })) }),
  doc: (id) => ({ get: async () => ({ exists: Boolean(docs[name]?.[id]), data: () => docs[name]?.[id] }) }),
});
const firestore = Object.assign(() => ({ collection }), { FieldValue: { serverTimestamp: () => 'now' } });
const trigger = () => ({ onCreate: (handler) => handler, onUpdate: (handler) => handler });
const chain = { document: trigger, onCall: (handler) => handler, onRequest: (handler) => handler };
const functionsModule = { firestore: chain, https: { ...chain, HttpsError: Error }, config: () => ({}), runWith: () => functionsModule };

const originalLoad = Module._load;
Module._load = function load(name, ...rest) {
  if (name === 'firebase-functions' || name === 'firebase-functions/v1') return functionsModule;
  if (name === 'firebase-admin') return { initializeApp() {}, firestore };
  if (name === 'stripe') return () => ({});
  return originalLoad.call(this, name, ...rest);
};
afterAll(() => { Module._load = originalLoad; });
const api = createRequire(import.meta.url)(path.resolve(import.meta.dirname, '../../functions/index.js'));

const pushed = () => fetch.mock.calls.flatMap(([, options]) => JSON.parse(options.body)).map((message) => message.to);
const created = (data) => ({ id: 'x', data: () => data, ref: { update: vi.fn(async () => {}) } });

beforeEach(() => {
  Object.keys(docs).forEach((name) => delete docs[name]);
  docs.users = {
    u1: { pushToken: 'ExponentPushToken[1]' }, u2: { pushToken: 'ExponentPushToken[2]' },
    blocked: { pushToken: 'ExponentPushToken[3]', isBlocked: true }, u4: {},
  };
  globalThis.fetch = vi.fn(async () => ({ ok: true, json: async () => ({ data: [] }), text: async () => '' }));
});

describe('push for a new notification', () => {
  it.each([['all', ['ExponentPushToken[1]', 'ExponentPushToken[2]']], ['u1', ['ExponentPushToken[1]']], ['admin', []], ['u4', []], ['gone', []]])(
    'for "%s"', async (userId, expected) => {
      const snap = created({ userId, title: 'T', body: 'B', sent: false });
      await api.broadcastNotification(snap);
      expect(pushed()).toEqual(expected);
      expect(snap.ref.update.mock.calls[0][0].sent).toBe(true);
    });

  it('does not send twice', async () => {
    await api.broadcastNotification(created({ userId: 'all', sent: true }));
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('total of a new order', () => {
  const order = (totalAmount, extra) => created({ orderNumber: 'AB-1', products: [{ productId: 'p', quantity: 2 }], totalAmount, ...extra });
  beforeEach(() => { docs.products = { p: { price: 100, category: 'Cookies' } }; });

  it('marks only orders with a wrong total', async () => {
    const good = order(350);
    const bad = order(1);
    const agreed = order(1, { customOrderId: 'r1' });
    const server = order(1, { source: 'android' }); // priced by placeOrder
    for (const snap of [good, bad, agreed, server]) await api.checkOrderTotal(snap);
    expect(good.ref.update).not.toHaveBeenCalled();
    expect(agreed.ref.update).not.toHaveBeenCalled();
    expect(server.ref.update).not.toHaveBeenCalled();
    expect(bad.ref.update).toHaveBeenCalledWith({ totalMismatch: true, expectedTotal: 350 });
  });
});
