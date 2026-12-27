// Eid rush on the emulator (`npm run test:load`): many customers order at the same moment. Uses the
// real order code and real transactions, never the real bakery. It counts reads and writes too, for the
// costs in docs/TESTING.md. Speed on this computer is not the speed of Google's servers.
import { createRequire } from 'node:module';
import { PORTS, PROJECTS } from '../../src/firebase/environments.js';

process.env.FIRESTORE_EMULATOR_HOST ||= `127.0.0.1:${PORTS.firestore}`;
const { projectId } = PROJECTS.local;
if (!projectId.startsWith('demo-')) throw new Error('Only for the demo project.');
const load = createRequire(new URL('../../functions/index.js', import.meta.url));
const { FieldValue, getFirestore, Transaction } = load('firebase-admin/firestore');
const db = getFirestore(load('firebase-admin/app').initializeApp({ projectId }));
class HttpsError extends Error { constructor(code, message, details) { super(message); this.code = code; this.details = details; } }
const api = load('./orders.js').createOrderApi({ db, FieldValue, HttpsError });

const used = { reads: 0, writes: 0 };
const { get } = Transaction.prototype;
Transaction.prototype.get = async function count(...args) { const found = await get.apply(this, args); used.reads += found.docs ? Math.max(1, found.docs.length) : 1; return found; };
for (const name of ['create', 'set', 'update']) {
  const write = Transaction.prototype[name];
  Transaction.prototype[name] = function count(...args) { used.writes += 1; return write.apply(this, args); };
}

const LIMIT = 4;
const day = new Date(Date.now() + 53 * 3600000).toISOString().slice(0, 10);
await db.doc('products/load-cake').set({ name: 'Eid Cake', category: 'Cakes', price: 1000 });
await db.doc('settings/global').set({ deliverySlots: [{ from: '10:00', to: '13:00', limit: 0 }, { from: '16:00', to: '19:00', limit: LIMIT }] });

let person = 0;
const order = async (slot) => {
  person += 1;
  const phone = `03${String(person).padStart(9, '0')}`;
  const started = Date.now();
  try {
    const { orderNumber } = await api.placeOrder({
      key: `load-test-key-${String(person).padStart(6, '0')}`, userName: 'Load', userPhone: phone, fulfillmentType: 'pickup', deliveryDate: day, slot, paymentMethod: 'cod',
      items: [{ productId: 'load-cake', quantity: 1, customization: { size: '2lb' } }], expectedTotal: 2000,
    }, { auth: { uid: `load${person}`, token: { phone_number: `+92${phone.slice(1)}` } } });
    return { orderNumber, time: Date.now() - started };
  } catch (error) { return { refused: error.details?.reason || error.message, time: Date.now() - started }; }
};
const rush = async (name, many, slot, wanted, seconds = 0) => {
  Object.assign(used, { reads: 0, writes: 0 });
  const answers = await Promise.all(Array.from({ length: many }, async (_, i) => {
    await new Promise((resolve) => { setTimeout(resolve, (i * seconds * 1000) / many); });
    return order(slot);
  }));
  const done = answers.filter((answer) => answer.orderNumber);
  const times = answers.map(({ time }) => time).sort((a, b) => a - b);
  const reasons = answers.filter(({ refused }) => refused).reduce((all, { refused }) => ({ ...all, [refused]: (all[refused] || 0) + 1 }), {});
  const good = done.length === wanted && new Set(done.map(({ orderNumber }) => orderNumber)).size === wanted && Object.keys(reasons).every((reason) => reason === 'slot-full');
  console.log(`${good ? 'OK  ' : 'BAD '} ${name}: ${done.length} of ${many} ordered, refused ${JSON.stringify(reasons)}; middle ${times[Math.floor(many / 2)]} ms, slowest ${times.at(-1)} ms; per order ${(used.reads / many).toFixed(1)} reads, ${(used.writes / many).toFixed(1)} writes (with retries)`);
  if (!good) process.exitCode = 1;
};
await order('10:00-13:00'); // the first one starts everything
await rush('1 customer', 1, '10:00-13:00', 1);
await rush('30 orders in 20 seconds', 30, '10:00-13:00', 30, 20);
await rush('15 in the same second', 15, '10:00-13:00', 15);
await rush(`10 for the last ${LIMIT} places`, 10, '16:00-19:00', LIMIT);
process.exit();
