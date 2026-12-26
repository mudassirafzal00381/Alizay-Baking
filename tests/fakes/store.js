// In-memory stand-in for Firebase, shared by the unit tests and the page crawler.
// It copies the Firestore behaviour that has caused real bugs here:
//  - `undefined` anywhere in a document is rejected
//  - a document over 1 MiB is rejected
//  - updating a document that does not exist fails

const MAX_DOC_BYTES = 1048576;

const createState = () => ({
  docs: new Map(), // full path -> data
  listeners: new Set(),
  failures: [], // { op, match, error }
  calls: [],
  accounts: new Map(), // email -> { uid, password }
  currentUser: null,
  authListeners: new Set(),
  nextId: 1,
  clock: 1700000000000,
});

const root = globalThis;
if (!root.__fakeFirebase) root.__fakeFirebase = createState();
export const state = () => root.__fakeFirebase;

export class FirebaseError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = 'FirebaseError';
    this.code = code;
  }
}

export class Timestamp {
  constructor(seconds, nanoseconds = 0) {
    this.seconds = seconds;
    this.nanoseconds = nanoseconds;
  }
  static fromMillis(ms) { return new Timestamp(Math.floor(ms / 1000), (ms % 1000) * 1e6); }
  static fromDate(date) { return Timestamp.fromMillis(date.getTime()); }
  static now() { return Timestamp.fromMillis(Date.now()); }
  toMillis() { return this.seconds * 1000 + this.nanoseconds / 1e6; }
  toDate() { return new Date(this.toMillis()); }
}

export class FieldOp {
  constructor(kind, value) { this.kind = kind; this.value = value; }
}

const isPlain = (v) => v && typeof v === 'object' && Object.prototype.toString.call(v) === '[object Object]'
  && !(v instanceof Timestamp) && !(v instanceof FieldOp);

export const clone = (v) => {
  if (Array.isArray(v)) return v.map(clone);
  if (isPlain(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)]));
  return v;
};

const resolve = (value, previous, path) => {
  if (value === undefined) {
    throw new FirebaseError('invalid-argument', `Unsupported field value: undefined (found in field ${path})`);
  }
  if (typeof value === 'function') {
    throw new FirebaseError('invalid-argument', `Unsupported field value: a function (found in field ${path})`);
  }
  if (value instanceof FieldOp) {
    if (value.kind === 'serverTimestamp') return Timestamp.now();
    if (value.kind === 'increment') return (typeof previous === 'number' ? previous : 0) + value.value;
    if (value.kind === 'arrayUnion') {
      const base = Array.isArray(previous) ? previous : [];
      return [...base, ...value.value.filter((x) => !base.includes(x))];
    }
  }
  if (value instanceof Date) return Timestamp.fromDate(value);
  if (Array.isArray(value)) {
    return value.map((x, i) => {
      if (Array.isArray(x)) throw new FirebaseError('invalid-argument', 'Nested arrays are not supported');
      return resolve(x, undefined, `${path}[${i}]`);
    });
  }
  if (isPlain(value)) {
    return Object.fromEntries(Object.entries(value).map(([k, x]) => [k, resolve(x, previous?.[k], `${path}.${k}`)]));
  }
  return value;
};

const checkSize = (path, data) => {
  const size = new TextEncoder().encode(JSON.stringify(data)).length;
  if (size > MAX_DOC_BYTES) {
    throw new FirebaseError('invalid-argument', `Document '${path}' cannot be written because its size (${size} bytes) exceeds the maximum allowed size of 1,048,576 bytes.`);
  }
};

const maybeFail = (op, path) => {
  const s = state();
  s.calls.push({ op, path });
  const i = s.failures.findIndex((f) => f.op === op && path.includes(f.match));
  if (i >= 0) {
    const [f] = s.failures.splice(i, 1);
    throw f.error;
  }
};

export const notify = () => {
  for (const l of [...state().listeners]) l();
};

export const write = (op, path, data, { merge = false, mustExist = false } = {}) => {
  maybeFail(op, path);
  const s = state();
  const prev = s.docs.get(path);
  if (mustExist && !prev) throw new FirebaseError('not-found', `No document to update: ${path}`);
  const next = merge ? { ...(prev || {}) } : {};
  for (const [key, value] of Object.entries(data)) {
    if (merge && key.includes('.')) {
      const parts = key.split('.');
      let target = next;
      for (const p of parts.slice(0, -1)) { target[p] = { ...(target[p] || {}) }; target = target[p]; }
      const last = parts[parts.length - 1];
      target[last] = resolve(value, target[last], key);
    } else {
      next[key] = resolve(value, prev?.[key], key);
    }
  }
  checkSize(path, next);
  s.docs.set(path, next);
  notify();
};

export const remove = (path) => {
  maybeFail('delete', path);
  state().docs.delete(path);
  notify();
};

export const read = (op, path) => { maybeFail(op, path); };
export const newId = () => `fakeid${String(state().nextId++).padStart(14, '0')}`;

// ---- helpers for tests ----
export const resetFake = () => { root.__fakeFirebase = createState(); };
export const seed = (docs) => {
  for (const [path, data] of Object.entries(docs)) state().docs.set(path, resolve(data, undefined, path));
  notify();
};
export const getData = (path) => clone(state().docs.get(path));
export const listData = (collectionPath) => {
  const depth = collectionPath.split('/').length + 1;
  return [...state().docs.entries()]
    .filter(([p]) => p.startsWith(`${collectionPath}/`) && p.split('/').length === depth)
    .map(([p, d]) => ({ id: p.split('/').pop(), ...clone(d) }));
};
export const failNext = (op, match = '', error = new FirebaseError('unavailable', 'fake failure')) => {
  state().failures.push({ op, match, error });
};
export const callsTo = (op, match = '') => state().calls.filter((c) => c.op === op && c.path.includes(match));
export const listenerCount = () => state().listeners.size;
export const addAccount = (email, password, uid) => state().accounts.set(email, { uid, password, email });
export const signInAs = (uid, email = `${uid}@example.test`) => {
  state().currentUser = uid ? { uid, email } : null;
  for (const l of [...state().authListeners]) l(state().currentUser);
};
