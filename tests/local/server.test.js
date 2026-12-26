// The real functions/index.js in the Functions emulator, called over the network like a
// phone, a browser or the admin panel does. This is the "done when" of Stage 2.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, getDocs, onSnapshot, orderBy, query, doc, getDoc, setDoc } from 'firebase/firestore';
import { FUNCTIONS_REGION, PORTS, PROJECTS } from '../../src/firebase/environments.js';
import { getSourceKey } from '../../src/utils/orderSource.js';
import { addDocs, createAccount } from './data.js';

const projectId = PROJECTS.local.projectId;
const run = Date.now().toString(36);
const password = 'pass1234';
const people = { customer: `c${run}`, staff: `s${run}` };
const tokens = {};
let env;
let staffDb;

const signIn = async (email) => {
  const response = await fetch(`http://127.0.0.1:${PORTS.auth}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  return (await response.json()).idToken;
};
// The emulator reads App Check tokens without checking the signature; the real server checks it
const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const appCheckToken = (appId) => `${part({ alg: 'none', typ: 'JWT' })}.${part({ sub: appId, aud: [`projects/${projectId}`] })}.${part('x')}`;

const call = async (name, data, { person = 'customer', appId } = {}) => {
  const response = await fetch(`http://127.0.0.1:${PORTS.functions}/${projectId}/${FUNCTIONS_REGION}/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(person ? { Authorization: `Bearer ${tokens[person]}` } : {}), ...(appId ? { 'X-Firebase-AppCheck': appCheckToken(appId) } : {}) },
    body: JSON.stringify({ data }),
  });
  const answer = await response.json();
  return answer;
};

let count = 0;
const tomorrow = new Date(Date.now() + 29 * 3600000).toISOString().slice(0, 10);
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
    expect((await getDocs(collection(staffDb, 'orders'))).size).toBe(before);
  });

  it('makes one order from six presses at the same moment', async () => {
    const same = order();
    const answers = await Promise.all(Array.from({ length: 6 }, () => call('placeOrder', same)));
    // every press gets a real answer, and it is always the same order
    for (const answer of answers) expect(answer.result).toMatchObject({ orderNumber: expect.stringMatching(/^AB-/), totalAmount: 2000 });
    expect(new Set(answers.map((answer) => answer.result.orderId)).size).toBe(1);
    expect(new Set(answers.map((answer) => answer.result.orderNumber)).size).toBe(1);
  });

  it('gives different numbers to customers who order at the same moment', async () => {
    const answers = await Promise.all(Array.from({ length: 5 }, () => call('placeOrder', order())));
    for (const answer of answers) expect(answer.error).toBeUndefined();
    expect(new Set(answers.map((answer) => answer.result.orderNumber)).size).toBe(5);
  });

  it('gives a number to an order of an old app version', async () => {
    const mine = doc(env.authenticatedContext(people.customer).firestore(), `orders/old${run}`);
    await setDoc(mine, { userId: people.customer, status: 'placed', products: [{ productId: 'server-cake', quantity: 1, customization: { size: '1lb' } }], totalAmount: 1, createdAt: new Date() });
    await expect.poll(async () => (await getDoc(mine)).data(), { timeout: 45000 }).toMatchObject({ orderNumber: expect.stringMatching(/^AB-/), totalMismatch: true });
    expect(getSourceKey((await getDoc(mine)).data())).toBe('old');
  });
});
