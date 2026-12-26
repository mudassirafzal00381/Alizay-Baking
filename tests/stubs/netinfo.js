let listener = () => {};
export const emit = (state) => listener(state);
export default {
  fetch: async () => ({ isConnected: true, isInternetReachable: null }),
  addEventListener: (fn) => { listener = fn; return () => { listener = () => {}; }; },
};
