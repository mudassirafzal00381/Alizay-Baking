import { state, write, remove, read, clone, newId, FieldOp, Timestamp, FirebaseError } from './store.js';

export { Timestamp };
export const getFirestore = () => ({ type: 'firestore' });
export const initializeFirestore = getFirestore;
export const setLogLevel = () => {};
export const connectFirestoreEmulator = () => {};
export const serverTimestamp = () => new FieldOp('serverTimestamp');
export const increment = (n) => new FieldOp('increment', n);
export const arrayUnion = (...v) => new FieldOp('arrayUnion', v);

const join = (base, segs) => [base.path, ...segs].filter(Boolean).join('/');
const checkSegments = (segs) => {
  for (const s of segs) {
    if (typeof s !== 'string' || s === '') throw new FirebaseError('invalid-argument', `Invalid path segment: ${s}`);
  }
};
export const collection = (base, ...segs) => {
  checkSegments(segs);
  const path = join(base, segs);
  return { type: 'collection', path, id: path.split('/').pop() };
};
export const collectionGroup = (_db, name) => ({ type: 'collectionGroup', path: name });
export const doc = (base, ...segs) => {
  if (base.type === 'collection' && segs.length === 0) segs = [newId()];
  checkSegments(segs);
  const path = join(base, segs);
  if (path.split('/').length % 2) throw new FirebaseError('invalid-argument', `Invalid document reference: ${path}`);
  return { type: 'document', path, id: path.split('/').pop() };
};

export const documentId = () => '__name__';
export const where = (field, op, value) => ({ kind: 'where', field, op, value });
export const orderBy = (field, dir = 'asc') => ({ kind: 'orderBy', field, dir });
export const limit = (n) => ({ kind: 'limit', n });
export const query = (base, ...parts) => ({ type: 'query', group: base.type === 'collectionGroup' || base.group, path: base.path, parts: [...(base.parts || []), ...parts] });

const comparable = (v) => (v instanceof Timestamp ? v.toMillis() : v instanceof Date ? v.getTime() : v);
const matches = (data, { field, op, value }) => {
  const a = comparable(data[field]);
  const b = comparable(value);
  if (a === undefined) return false;
  switch (op) {
    case '==': return a === b;
    case '!=': return a !== b;
    case '>=': return a >= b;
    case '<=': return a <= b;
    case '>': return a > b;
    case '<': return a < b;
    case 'in': return value.includes(a);
    default: throw new Error(`fake firestore: operator ${op} not supported`);
  }
};

const docSnap = (path) => {
  const data = state().docs.get(path);
  return {
    id: path.split('/').pop(),
    ref: { type: 'document', path, id: path.split('/').pop() },
    exists: () => data !== undefined,
    data: () => clone(data),
  };
};

const runQuery = (q) => {
  const depth = q.path.split('/').length + 1;
  let paths = [...state().docs.keys()].filter((p) => (q.group ? p.split('/').at(-2) === q.path : p.startsWith(`${q.path}/`) && p.split('/').length === depth));
  for (const part of q.parts || []) {
    if (part.kind === 'where') paths = paths.filter((p) => matches({ ...state().docs.get(p), __name__: p.split('/').at(-1) }, part));
    if (part.kind === 'orderBy') {
      const get = (p) => comparable(state().docs.get(p)[part.field]);
      // Like Firestore: documents without the field are left out
      paths = paths.filter((p) => get(p) !== undefined)
        .sort((a, b) => (get(a) < get(b) ? -1 : get(a) > get(b) ? 1 : 0) * (part.dir === 'desc' ? -1 : 1));
    }
    if (part.kind === 'limit') paths = paths.slice(0, part.n);
  }
  const docs = paths.map(docSnap);
  return { docs, size: docs.length, empty: docs.length === 0, forEach: (fn) => docs.forEach(fn) };
};

export const getDoc = async (ref) => { read('get', ref.path); return docSnap(ref.path); };
export const getDocs = async (q) => { read('list', q.path); return runQuery(q); };
export const getCountFromServer = async (q) => ({ data: () => ({ count: runQuery(q).size }) });
export const addDoc = async (col, data) => {
  const ref = doc(col);
  write('add', ref.path, data);
  return ref;
};
export const setDoc = async (ref, data, options = {}) => write('set', ref.path, data, { merge: !!options.merge });
export const updateDoc = async (ref, data) => write('update', ref.path, data, { merge: true, mustExist: true });
export const deleteDoc = async (ref) => remove(ref.path);

export const writeBatch = () => {
  const ops = [];
  const batch = {
    set: (ref, data, options) => { ops.push(() => write('set', ref.path, data, { merge: !!options?.merge })); return batch; },
    update: (ref, data) => { ops.push(() => write('update', ref.path, data, { merge: true, mustExist: true })); return batch; },
    delete: (ref) => { ops.push(() => remove(ref.path)); return batch; },
    commit: async () => {
      const before = new Map(state().docs);
      try { ops.forEach((op) => op()); } catch (e) { state().docs = before; throw e; }
    },
  };
  return batch;
};

export const onSnapshot = (target, onNext, onError) => {
  let last;
  let active = true;
  const emit = () => {
    if (!active) return;
    try {
      const snap = target.type === 'document' ? docSnap(target.path) : runQuery(target);
      const key = JSON.stringify(target.type === 'document' ? (snap.data() ?? null) : snap.docs.map((d) => [d.id, d.data()]));
      if (key === last) return;
      last = key;
      onNext(snap);
    } catch (e) { if (onError) onError(e); else throw e; }
  };
  const failure = state().failures.findIndex((f) => f.op === 'listen' && target.path.includes(f.match));
  if (failure >= 0) {
    const [f] = state().failures.splice(failure, 1);
    queueMicrotask(() => active && onError?.(f.error));
    return () => { active = false; };
  }
  const listener = () => queueMicrotask(emit);
  state().listeners.add(listener);
  queueMicrotask(emit);
  return () => { active = false; state().listeners.delete(listener); };
};
