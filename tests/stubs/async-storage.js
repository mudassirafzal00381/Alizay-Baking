export const storage = new Map();
export default {
  getItem: async (key) => (storage.has(key) ? storage.get(key) : null),
  setItem: async (key, value) => { storage.set(key, value); },
  getAllKeys: async () => [...storage.keys()],
  removeItem: async (key) => { storage.delete(key); },
};
