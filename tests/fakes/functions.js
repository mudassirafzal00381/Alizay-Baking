// Stand-in for the Cloud Functions: runs the bakery's real functions/orders.js on the
// in-memory Firestore, so the app and the admin panel are tested with the real server rules.
import accountModule from '../../functions/account.js';
import ordersModule from '../../functions/orders.js';
import paymentsModule from '../../functions/payments.js';
import problemsModule from '../../functions/problems.js';
import reviewsModule from '../../functions/reviews.js';
import teamModule from '../../functions/team.js';
import visitsModule from '../../functions/visits.js';
import { state, write, clone, newId, remove, FieldOp, FirebaseError } from './store.js';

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

// The part of firebase-admin that the functions use
const snapshot = (path) => { const data = state().docs.get(path); return { exists: data !== undefined, id: path.split('/').pop(), ref: docRef(path), data: () => clone(data) }; };
const docRef = (path) => ({
  id: path.split('/').pop(), path, collection: (name) => colRef(`${path}/${name}`),
  get: async () => snapshot(path),
  set: async (data, options = {}) => write('set', path, data, { merge: options.merge === true }),
  update: async (data) => write('update', path, data, { merge: true, mustExist: true }),
  delete: async () => remove(path),
});
const colRef = (path) => ({
  doc: (id) => docRef(`${path}/${id || newId()}`),
  where: (field, sign, value) => queryOf({ path, wanted: [[field, value, sign]] }),
});
const queryOf = (query) => ({
  query,
  where: (field, sign, value) => queryOf({ ...query, wanted: [...query.wanted, [field, value, sign]] }),
  limit: (max) => queryOf({ ...query, max }),
  select: () => queryOf(query),
  get: async () => runQuery(query),
});
const runQuery = ({ path, wanted, max }) => ({
  docs: [...state().docs].filter(([key, data]) => key.startsWith(`${path}/`) && key.split('/').length === path.split('/').length + 1 && wanted.every(([field, value, sign]) => ({ '>': data[field] > value, '>=': data[field] >= value, '<=': data[field] <= value, '<': data[field] < value, in: Array.isArray(value) && value.includes(data[field]) }[sign] ?? data[field] === value)))
    .slice(0, max).map(([key]) => snapshot(key)),
});
let queue = Promise.resolve(); // one transaction after the other
export const adminDb = {
  collection: colRef,
  recursiveDelete: async (ref) => { [...state().docs.keys()].filter((key) => key === ref.path || key.startsWith(`${ref.path}/`)).forEach(remove); },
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
        set: (ref, data, { merge = false } = {}) => { changes.push(() => write('set', ref.path, data, { merge })); },
        update: (ref, data) => { changes.push(() => write('update', ref.path, data, { merge: true, mustExist: true })); },
        delete: (ref) => { changes.push(() => remove(ref.path)); },
      });
      const before = new Map(state().docs);
      try { changes.forEach((change) => change()); } catch (error) { state().docs = before; throw error; }
      return result;
    });
    queue = run.catch(() => {});
    return run;
  },
};

export const adminAuth = {
  deleteUser: async (uid) => {
    const found = [...state().accounts].find(([, account]) => account.uid === uid);
    if (!found) throw new FirebaseError('auth/user-not-found');
    state().accounts.delete(found[0]);
  },
  updateUser: async (uid, { multiFactor }) => {
    const account = [...state().accounts.values()].find((one) => one.uid === uid);
    if (account && multiFactor?.enrolledFactors === null) delete account.secondStep;
  },
  revokeRefreshTokens: async (uid) => { state().calls.push({ op: 'revoke', path: uid }); },
};

const tools = { db: adminDb, auth: adminAuth, FieldValue, HttpsError };
const api = { ...ordersModule.createOrderApi(tools), ...accountModule.createAccountApi(tools), ...problemsModule.createProblemApi(tools), ...paymentsModule.createPaymentApi(tools), ...teamModule.createTeamApi(tools), ...reviewsModule.createReviewApi(tools), ...visitsModule.createVisitApi(tools) };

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
      ...(user ? { auth: { uid: user.uid, token: { email: user.email, phone_number: user.phoneNumber, auth_time: user.loginAt, firebase: user.secondFactor ? { sign_in_second_factor: user.secondFactor } : {} } } } : {}),
      ...(state().appId ? { app: { appId: state().appId } } : {}),
    });
  } catch (error) {
    if (error instanceof HttpsError) throw fail(error.code, error.message, error.details);
    throw fail('internal', 'internal');
  }
  lose('answer'); // failNext('answer', 'placeOrder'): done, but the answer got lost
  return { data: result };
};
