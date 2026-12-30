// The real functions/index.js in the Functions emulator, called over the network like a
// phone, a browser or the admin panel does. This is the "done when" of Stage 2.
import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, collectionGroup, doc, getDoc, getDocs, onSnapshot, orderBy, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { PORTS, PROJECTS } from '../../src/firebase/environments.js';
import { getSourceKey } from '../../src/utils/orderSource.js';
import { callFunction, signIn as getToken } from './call.js';
import { addDocs, createAccount } from './data.js';

const projectId = PROJECTS.local.projectId;
const run = Date.now().toString(36);
const password = 'pass1234';
const people = { customer: `c${run}`, staff: `s${run}` };
const tokens = {};
let env;
let staffDb;

const signIn = (email) => getToken(email, password);
const call = (name, data, { person = 'customer', appId } = {}) => callFunction(name, data, { token: person && tokens[person], appId });

let count = 0;
const inDays = (days) => new Date(Date.now() + (days * 24 + 5) * 3600000).toISOString().slice(0, 10); // in Pakistan
const tomorrow = inDays(2); // everything needs 24 hours, so not the next day after 5 PM
const order = (extra = {}) => ({
  key: `server-test-${run}-${count += 1}`, userName: 'Sara', userPhone: '03001234567', fulfillmentType: 'pickup', deliveryDate: tomorrow,
  deliveryTime: '5 PM', paymentMethod: 'cod', items: [{ productId: 'server-cake', quantity: 1, customization: { size: '2lb' } }], expectedTotal: 2000, ...extra,
});

beforeAll(async () => {
  await addDocs({
    'products/server-cake': { name: 'Cake', category: 'Cakes', price: 1000 },
    [`users/${people.customer}`]: { name: 'Sara' },
    [`users/${people.staff}`]: { name: 'Sam', role: 'staff' },
  });
  for (const [person, uid] of Object.entries(people)) {
    await createAccount({ uid, email: `${uid}@example.test`, password });
    tokens[person] = await signIn(`${uid}@example.test`);
  }
  await call('placeOrder', {}); // the first call starts the server, which takes some seconds
  env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: PORTS.firestore } });
  staffDb = env.authenticatedContext(people.staff).firestore();
});
afterAll(() => env?.cleanup());

describe('orders on the real server', () => {
  it('shows one order from every source live in one list, each with its own badge and number', async () => {
    const seen = new Map();
    const stop = onSnapshot(query(collection(staffDb, 'orders'), orderBy('createdAt', 'desc')), (list) => list.docs.forEach((d) => seen.set(d.id, d.data())));
    const sent = {
      website: await call('placeOrder', order(), { appId: '1:000000000000:web:demo-website' }),
      android: await call('placeOrder', order(), { appId: '1:1:android:demo' }),
      ios: await call('placeOrder', order(), { appId: '1:1:ios:demo' }),
      whatsapp: await call('placeOrder', order({ channel: 'whatsapp' }), { person: 'staff' }),
      phone: await call('placeOrder', order({ channel: 'phone' }), { person: 'staff' }),
      walk_in: await call('placeOrder', order({ channel: 'walk_in' }), { person: 'staff' }),
      unverified: await call('placeOrder', order()),
    };
    for (const [source, answer] of Object.entries(sent)) expect(answer.error, source).toBeUndefined();
    const ids = Object.values(sent).map((answer) => answer.result?.orderId);
    await expect.poll(() => ids.every((id) => seen.has(id)), { timeout: 20000 }).toBe(true);
    stop();
    for (const [source, answer] of Object.entries(sent)) expect(getSourceKey(seen.get(answer.result.orderId))).toBe(source);
    expect(new Set(Object.values(sent).map((answer) => answer.result.orderNumber)).size).toBe(7);
  });

  it('refuses a forged source, a forged price and a forged channel', async () => {
    const before = (await getDocs(collection(staffDb, 'orders'))).size;
    expect((await call('placeOrder', order({ source: 'website' }))).error.status).toBe('INVALID_ARGUMENT');
    expect((await call('placeOrder', order({ expectedTotal: 1 }))).error).toMatchObject({ status: 'FAILED_PRECONDITION', details: { totalAmount: 2000 } });
    expect((await call('placeOrder', order({ channel: 'phone' }))).error.status).toBe('PERMISSION_DENIED');
    expect((await call('placeOrder', order(), { person: null })).error.status).toBe('UNAUTHENTICATED');
    expect((await call('placeOrder', order({ deliveryDate: inDays(0) }))).error.details.reason).toMatch(/too-soon|choose-slot/);
    expect((await call('placeOrder', order({ deliveryDate: inDays(60) }))).error.details.reason).toBe('too-far');
    expect((await getDocs(collection(staffDb, 'orders'))).size).toBe(before);
  });

  it('lets a guest order without a code, waiting for the bakery, three times a day', async () => {
    const guest = (extra) => call('placeOrder', order({ userPhone: '03219876543', confirmBy: 'call', ...extra }), { person: null, appId: '1:000000000000:web:demo-website' });
    const { result } = await guest();
    expect(result.status).toBe('awaiting_confirmation');
    const saved = (await getDoc(doc(staffDb, 'orders', result.orderId))).data();
    expect(saved).toMatchObject({ userId: 'guest', source: 'website', confirmBy: 'call', phoneVerified: false });
    expect((await guest({ trap: 'x' })).error.status).toBe('INVALID_ARGUMENT');
    await guest(); await guest();
    expect((await guest()).error.status).toBe('RESOURCE_EXHAUSTED');
  });

  it('makes one order when the button is pressed twice', async () => {
    const same = order();
    const answers = await Promise.all([call('placeOrder', same), call('placeOrder', same)]);
    for (const answer of answers) expect(answer.result).toMatchObject({ orderNumber: expect.stringMatching(/^AB-/), totalAmount: 2000 });
    expect(answers[0].result).toEqual(answers[1].result);
  });

  it('gives a number to an order of an old app version', async () => {
    const mine = doc(env.authenticatedContext(people.customer).firestore(), `orders/old${run}`);
    await setDoc(mine, { userId: people.customer, status: 'placed', products: [{ productId: 'server-cake', quantity: 1, customization: { size: '1lb' } }], totalAmount: 1, createdAt: new Date() });
    await expect.poll(async () => (await getDoc(mine)).data(), { timeout: 45000 }).toMatchObject({ orderNumber: expect.stringMatching(/^AB-/), totalMismatch: true });
    expect(getSourceKey((await getDoc(mine)).data())).toBe('old');
  });
});

describe('money and access on the real server', () => {
  it('lets only the bakery confirm money, once for every transaction ID', async () => {
    const [first, second] = [await call('placeOrder', order({ channel: 'phone' }), { person: 'staff' }), await call('placeOrder', order({ channel: 'phone' }), { person: 'staff' })].map(({ result }) => result.orderId);
    const pay = (orderId, person) => call('confirmPayment', { key: `pay-${orderId}`, orderId, amount: 500, method: 'raast', reference: `TX${run}` }, { person });
    expect((await pay(first, 'customer')).error.status).toBe('PERMISSION_DENIED');
    expect((await pay(first, null)).error.status).toBe('UNAUTHENTICATED');
    expect((await pay(first, 'staff')).result).toEqual({ advancePaid: 500 });
    expect((await pay(first, 'staff')).result).toEqual({ advancePaid: 500 });
    expect((await pay(second, 'staff')).error).toMatchObject({ status: 'FAILED_PRECONDITION', details: { reason: 'used-before' } });
    expect((await call('cancelPayment', { orderId: first, paymentId: `pay-${first}` }, { person: 'staff' })).error.status).toBe('PERMISSION_DENIED');
  });

  it('gives money back only when the owner does it, and the owner sees all payments together', async () => {
    const { orderId } = (await call('placeOrder', order({ channel: 'phone' }), { person: 'staff' })).result;
    expect((await call('confirmPayment', { key: `pay-${orderId}`, orderId, amount: 500, method: 'cash' }, { person: 'staff' })).result).toEqual({ advancePaid: 500 });
    await env.withSecurityRulesDisabled((context) => updateDoc(doc(context.firestore(), 'orders', orderId), { status: 'cancelled' }));
    const back = (person) => call('refundPayment', { key: `back-${orderId}`, orderId, amount: 500, method: 'cash', reason: 'Cancelled in time' }, { person });
    expect((await back('customer')).error.status).toBe('PERMISSION_DENIED');
    expect((await back('staff')).error.status).toBe('PERMISSION_DENIED');
    await addDocs({ [`users/boss${run}`]: { name: 'Olivia', role: 'owner' } });
    await createAccount({ uid: `boss${run}`, email: `boss${run}@example.test`, password });
    tokens.boss = await signIn(`boss${run}@example.test`);
    expect((await back('boss')).result).toEqual({ advancePaid: 0 });
    expect((await back('boss')).result).toEqual({ advancePaid: 0 });
    // The same question as the page Payments asks
    const all = await getDocs(query(collectionGroup(env.authenticatedContext(`boss${run}`).firestore(), 'payments'), where('at', '>=', new Date(Date.now() - 600000)), where('at', '<', new Date(Date.now() + 600000)), orderBy('at', 'desc')));
    expect(all.docs.map((item) => item.data()).filter((line) => line.orderId === orderId).map(({ type, amount }) => [type, amount])).toEqual([['refund', 500], ['payment', 500]]);
  });

  it('writes down a new role that nobody gave in the admin panel', async () => {
    await addDocs({ [`users/x${run}`]: { name: `Thief ${run}`, role: 'owner' } });
    const lines = async () => {
      let texts;
      await env.withSecurityRulesDisabled(async (context) => { texts = (await getDocs(collection(context.firestore(), 'securityEvents'))).docs.map((item) => item.data().text); });
      return texts.join(' ');
    };
    await expect.poll(lines, { timeout: 45000 }).toContain(`Thief ${run} is now`);
    expect(await lines()).toContain('not changed in the admin panel');
  });
});

describe('deleting an account', () => {
  const person = { uid: `d${run}`, email: `d${run}@example.test` };
  beforeAll(async () => {
    await addDocs({ [`users/${person.uid}`]: { name: 'Zara', phone: '03007654321' }, [`users/${person.uid}/addresses/a1`]: { city: 'Lahore' }, [`chats/chat_${person.uid}/messages/m1`]: { text: 'Hi', senderId: person.uid } });
    await createAccount({ ...person, password });
    tokens.leaver = await signIn(person.email);
  });

  it('removes the person at once, and from an open order when it is delivered', async () => {
    const { result } = await call('placeOrder', order({ userName: 'Zara', userPhone: '03007654321' }), { person: 'leaver' });
    const saved = doc(staffDb, 'orders', result.orderId);
    expect((await call('deleteAccount', { confirm: 'delete' }, { person: null })).error.status).toBe('UNAUTHENTICATED');
    expect((await call('deleteAccount', { confirm: 'delete' }, { person: 'leaver' })).result).toEqual({ deleted: true, openOrders: 1 });
    expect(await signIn(person.email)).toBeUndefined();
    await env.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      expect((await getDoc(doc(db, 'users', person.uid))).exists()).toBe(false);
      expect((await getDocs(collection(db, `users/${person.uid}/addresses`))).size).toBe(0);
      expect((await getDocs(collection(db, `chats/chat_${person.uid}/messages`))).size).toBe(0);
    });
    expect((await getDoc(saved)).data().userPhone).toBe('03007654321'); // the driver still needs it
    await env.withSecurityRulesDisabled((context) => updateDoc(doc(context.firestore(), 'orders', result.orderId), { status: 'delivered' }));
    await expect.poll(async () => JSON.stringify((await getDoc(saved)).data()), { timeout: 45000 }).not.toMatch(/Zara|03007654321/);
    expect((await getDoc(saved)).data()).toMatchObject({ totalAmount: 2000, orderNumber: result.orderNumber });
  });

  it('keeps the accounts of the bakery', async () => {
    expect((await call('deleteAccount', { confirm: 'delete' }, { person: 'staff' })).error.status).toBe('PERMISSION_DENIED');
    expect((await getDoc(doc(staffDb, 'users', people.staff))).exists()).toBe(true);
  });

  it('collects an app error without personal data, from anybody', async () => {
    expect((await call('reportProblem', { message: `Broken ${run} for a@b.test`, platform: 'android', version: '1.0.0', place: ['pay'] }, { person: null })).result).toEqual({ saved: true });
  });
});

// The emulator answers one call after the other. Here the same code gets everything at the
// same moment, with the real transactions of Firestore.
describe('a guest on the website', () => {
  const auth = `http://127.0.0.1:${PORTS.auth}`;
  const account = async (action, body) => (await fetch(`${auth}/identitytoolkit.googleapis.com/v1/accounts:${action}?key=demo-key`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })).json();
  const phone = `0333${String(Date.now()).slice(-7)}`;

  beforeAll(async () => {
    const phoneNumber = `+92${phone.slice(1)}`;
    const { sessionInfo } = await account('sendVerificationCode', { phoneNumber, recaptchaToken: 'x' });
    const { verificationCodes } = await (await fetch(`${auth}/emulator/v1/projects/${projectId}/verificationCodes`)).json();
    const { code } = verificationCodes.filter((item) => item.phoneNumber === phoneNumber).at(-1);
    tokens.guest = (await account('signInWithPhoneNumber', { sessionInfo, code })).idToken;
  });

  it('orders with a checked mobile number, and finds the order with its number and phone', async () => {
    const { result } = await call('placeOrder', order({ userName: 'Nida', userPhone: phone, client: { platform: 'website' } }), { person: 'guest', appId: '1:000000000000:web:demo-website' });
    const saved = (await getDoc(doc(staffDb, 'orders', result.orderId))).data();
    expect(saved).toMatchObject({ userName: 'Nida', userPhone: phone, source: 'website' });
    const found = await call('trackOrder', { orderNumber: result.orderNumber, phone }, { person: null });
    expect(found.result).toMatchObject({ orderNumber: result.orderNumber, status: 'placed', totalAmount: 2000 });
    expect(JSON.stringify(found.result)).not.toContain('Nida');
    expect((await call('trackOrder', { orderNumber: result.orderNumber, phone: '03000000000' }, { person: null })).error.status).toBe('NOT_FOUND');
  });

  it('cannot order without a checked number', async () => {
    expect((await call('placeOrder', order(), { person: null })).error.status).toBe('UNAUTHENTICATED');
  });
});

describe('orders at the same moment', () => {
  let api;
  beforeAll(() => {
    process.env.FIRESTORE_EMULATOR_HOST ||= `127.0.0.1:${PORTS.firestore}`;
    const load = createRequire(new URL('../../functions/index.js', import.meta.url));
    const app = load('firebase-admin/app').initializeApp({ projectId }, 'same-moment');
    const { FieldValue, getFirestore } = load('firebase-admin/firestore');
    class HttpsError extends Error {}
    api = load('./orders.js').createOrderApi({ db: getFirestore(app), FieldValue, HttpsError });
  });
  const context = () => ({ auth: { uid: people.customer, token: {} } });

  it('makes one order from six presses', async () => {
    const same = order();
    const answers = await Promise.all(Array.from({ length: 6 }, () => api.placeOrder(same, context())));
    expect(new Set(answers.map((answer) => `${answer.orderId} ${answer.orderNumber}`)).size).toBe(1);
  });

  it('gives eight orders eight different numbers', async () => {
    const answers = await Promise.all(Array.from({ length: 8 }, (_, i) => api.placeOrder(order(), { auth: { uid: `guest${run}${i}`, token: { phone_number: `+92300765432${i}` } } })));
    expect(new Set(answers.map((answer) => answer.orderNumber)).size).toBe(8);
  });
});

// The same code as the scheduled function, with the real library of the server
it('looks after the bakery, and tells the owner about a fault once', async () => {
  const load = createRequire(new URL('../../functions/package.json', import.meta.url));
  process.env.FIRESTORE_EMULATOR_HOST = `127.0.0.1:${PORTS.firestore}`;
  const { initializeApp, deleteApp } = load('firebase-admin/app');
  const { FieldValue, getFirestore } = load('firebase-admin/firestore');
  const app = initializeApp({ projectId }, `watch-${run}`);
  const db = getFirestore(app);
  const owner = `watch-owner-${run}`;
  await addDocs({ [`users/${owner}`]: { name: 'Olivia', role: 'owner' } });
  const { tellOwners } = load('./team.js').createTeamApi({ db, FieldValue });
  const { guard, lookAfter } = load('./watch.js').createWatch({ db, FieldValue, HttpsError: class extends Error {}, tellOwners, listBackups: async () => [] });
  await expect(guard('orders', async () => { throw new Error('broken on purpose'); })()).rejects.toThrow('broken');
  const results = await lookAfter();
  expect(Object.entries(results).filter(([, { ok }]) => ok === null).map(([name]) => name)).toEqual(['website']); // no address here; all others could be asked
  expect(results.orders.text).toMatch(/failed/);
  await lookAfter();
  const messages = (await db.collection('notifications').where('userId', '==', owner).get()).docs.map((item) => item.data().body);
  expect(messages.filter((text) => /Orders failed/.test(text))).toHaveLength(1);
  await deleteApp(app);
});
