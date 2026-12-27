// The storage of the phone, with the limits of Android: one entry over 2 MB cannot be read
// again, and nothing more can be written when the storage is full.
export const storage = new Map();
export const limits = { full: false };
const ROW = 2 * 1024 * 1024;
export default {
  getItem: async (key) => {
    if (!storage.has(key)) return null;
    if (storage.get(key).length > ROW) throw new Error('Row too big to fit into CursorWindow');
    return storage.get(key);
  },
  setItem: async (key, value) => {
    if (limits.full) throw new Error('database or disk is full');
    storage.set(key, value);
  },
  getAllKeys: async () => [...storage.keys()],
  removeItem: async (key) => { storage.delete(key); },
};
