// Stand-in for the Cloud Functions: runs the bakery's real functions/orders.js on the
// in-memory Firestore, so the app and the admin panel are tested with the real server rules.
import ordersModule from '../../functions/orders.js';
import { state, write, clone, newId, FieldOp, FirebaseError } from './store.js';

export class HttpsError extends Error {
  constructor(code, message, details) {
    super(message);
    this.code = code;
    this.details = details;
  }
}
export const FieldValue = {
  serverTimestamp: () => new FieldOp('serverTimestamp'),
  increment: (n) => new FieldOp('increment', n),
};

// The part of firebase-admin that functions/orders.js uses
const docRef = (path) => ({ id: path.split('/').pop(), path, collection: (name) => colRef(`${path}/${name}`) });
const colRef = (path) => ({
  doc: (id) => docRef(`${path}/${id || newId()}`),
  where: (field, _equals, value) => ({ limit: (max) => ({ query: { path, field, value, max } }) }),
});
const runQuery = ({ path, field, value, max }) => ({
  docs: [...state().docs].filter(([key, data]) => key.startsWith(`${path}/`) && key.split('/').length === 2 && data[field] === value)
    .slice(0, max).map(([key, data]) => ({ id: key.split('/').pop(), data: () => clone(data) })),
});
let queue = Promise.resolve(); // one transaction after the other
export const adminDb = {
  collection: colRef,
  runTransaction: (work) => {
    const run = queue.then(async () => {
      const changes = [];
      const result = await work({
        get: async (ref) => {
          if (changes.length) throw new Error('Firestore transactions require all reads to be executed before all writes.');
          if (ref.query) return runQuery(ref.query);
          const data = state().docs.get(ref.path);
          return { exists: data !== undefined, id: ref.id, data: () => clone(data) };
        },
        create: (ref, data) => { changes.push(() => { if (state().docs.has(ref.path)) throw new Error('already exists'); write('add', ref.path, data); }); },
        set: (ref, data) => { changes.push(() => write('set', ref.path, data)); },
        update: (ref, data) => { changes.push(() => write('update', ref.path, data, { merge: true, mustExist: true })); },
      });
      const before = new Map(state().docs);
      try { changes.forEach((change) => change()); } catch (error) { state().docs = before; throw error; }
      return result;
    });
    queue = run.catch(() => {});
    return run;
  },
};

const api = ordersModule.createOrderApi({ db: adminDb, FieldValue, HttpsError });

export const getFunctions = () => ({ type: 'functions' });
export const connectFunctionsEmulator = () => {};
// Tests choose the calling app with setApp('1:1:android:demo'); null means App Check is off
export const setApp = (appId) => { state().appId = appId; };

export const httpsCallable = (_functions, name) => async (data) => {
  const user = state().currentUser;
  const fail = (code, message, details) => Object.assign(new FirebaseError(`functions/${code}`, message), { details });
  const lose = (when) => {
    const i = state().failures.findIndex((f) => f.op === when && name.includes(f.match));
    if (i >= 0) { state().failures.splice(i, 1); throw fail('unavailable', 'no connection'); }
  };
  lose('request'); // failNext('request', 'placeOrder'): never arrived
  let result;
  try {
    result = await api[name](JSON.parse(JSON.stringify(data)), {
      ...(user ? { auth: { uid: user.uid, token: { email: user.email, phone_number: user.phoneNumber } } } : {}),
      ...(state().appId ? { app: { appId: state().appId } } : {}),
    });
  } catch (error) {
    if (error instanceof HttpsError) throw fail(error.code, error.message, error.details);
    throw fail('internal', 'internal');
  }
  lose('answer'); // failNext('answer', 'placeOrder'): done, but the answer got lost
  return { data: result };
};
