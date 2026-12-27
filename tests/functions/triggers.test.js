// Runs the real functions/index.js with a pretend Firebase and a pretend push service
import Module, { createRequire } from 'node:module';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const docs = {};
const collection = (name) => ({
  get: async () => ({ docs: Object.entries(docs[name] || {}).map(([id, data]) => ({ id, data: () => data })) }),
  where: (field, _equals, value) => ({ get: async () => ({ docs: Object.entries(docs[name] || {}).filter(([, data]) => data[field] === value).map(([id]) => ({ ref: { update: async (change) => Object.assign(docs[name][id], change) } })) }) }),
  doc: (id) => ({ get: async () => ({ exists: Boolean(docs[name]?.[id]), data: () => docs[name]?.[id] }), set: async (data) => { docs[name] = { ...docs[name], [id]: { ...docs[name]?.[id], ...data } }; } }),
});
const trigger = () => ({ onCreate: (handler) => handler, onUpdate: (handler) => handler, onWrite: (handler) => handler });
const chain = { document: trigger, onCall: (handler) => handler, onRequest: (handler) => handler };
chain.schedule = () => ({ onRun: (handler) => handler });
const functionsModule = { pubsub: chain, firestore: chain, https: { ...chain, HttpsError: class extends Error {} }, config: () => ({}), runWith: () => functionsModule, region: () => functionsModule };

const originalLoad = Module._load;
Module._load = function load(name, ...rest) {
  if (name === 'firebase-functions' || name === 'firebase-functions/v1') return functionsModule;
  if (name === 'firebase-admin/app') return { initializeApp() {} };
  if (name === 'firebase-admin/auth') return { getAuth: () => ({}) };
  if (name === 'firebase-admin/firestore') return { getFirestore: () => ({ collection }), FieldValue: { serverTimestamp: () => 'now', increment: (by) => by } };
  return originalLoad.call(this, name, ...rest);
};
afterAll(() => { Module._load = originalLoad; });
const api = createRequire(import.meta.url)(path.resolve(import.meta.dirname, '../../functions/index.js'));

const pushed = () => fetch.mock.calls.flatMap(([, options]) => JSON.parse(options.body)).map((message) => message.to);
const created = (data) => ({ id: 'x', data: () => data, ref: { update: vi.fn(async () => {}) } });

beforeEach(() => {
  Object.keys(docs).forEach((name) => delete docs[name]);
  docs.users = {
    u1: { pushToken: 'ExponentPushToken[1]', offersEnabled: true }, u2: { pushToken: 'ExponentPushToken[2]', offersEnabled: true },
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

  const receivers = async (notification) => { await api.broadcastNotification(created(notification)); return pushed(); };
  it('sends offers only to customers who asked for them', async () => {
    docs.users.u1 = { pushToken: 'ExponentPushToken[1]' };
    docs.users.u2.offersEnabled = false;
    expect(await receivers({ userId: 'all', type: 'promo' })).toEqual([]);
    expect(await receivers({ userId: 'u1' })).toEqual([]);
    expect(await receivers({ userId: 'u1', type: 'order' })).toEqual(['ExponentPushToken[1]']);
  });
  it('sends nothing to a customer who switched everything off', async () => {
    docs.users.u1 = { pushToken: 'ExponentPushToken[1]', notificationsEnabled: false };
    expect(await receivers({ userId: 'u1', type: 'order' })).toEqual([]);
  });
  it('survives when the customer deletes the notification at that moment', async () => {
    const gone = (code) => ({ ...created({ userId: 'u1', title: 'T' }), ref: { update: async () => { throw Object.assign(new Error('gone'), { code }); } } });
    await expect(api.broadcastNotification(gone(5))).resolves.toBeUndefined();
    await expect(api.broadcastNotification(gone(13))).rejects.toThrow('gone');
  });
  it('does not answer for a deleted account', async () => expect(await receivers({ userId: 'deleted', type: 'order' })).toEqual([]));
  it('forgets phones where the app was removed', async () => {
    fetch.mockResolvedValue({ json: async () => ({ data: [{ status: 'ok' }, { status: 'error', details: { error: 'DeviceNotRegistered' } }] }) });
    await receivers({ userId: 'all', type: 'promo' });
    expect(docs.users.u1.pushToken).toBe('ExponentPushToken[1]');
    expect(docs.users.u2.pushToken).toBeNull();
  });

  it('does not send twice', async () => {
    await api.broadcastNotification(created({ userId: 'all', sent: true }));
    expect(fetch).not.toHaveBeenCalled();
  });
});

it('has no door for card payments that nobody uses', () => expect(Object.keys(api)).not.toContain('createPaymentIntent'));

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

// functions/watch.js counts faults only when index.js puts it around these functions
it.each([['placeOrder', 'orders'], ['requestCustomOrder', 'orders'], ['confirmPayment', 'payments'], ['cancelPayment', 'payments'], ['refundPayment', 'payments']])(
  'a fault inside %s is counted for the owner', async (name, kind) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const breaks = () => { throw new TypeError('broken on purpose'); };
    await expect(api[name](new Proxy({}, { ownKeys: breaks, get: breaks }), { get auth() { return breaks(); } })).rejects.toThrow('broken on purpose');
    expect(Object.values(docs.watch || {})).toEqual([{ [kind]: 1 }]);
  });
