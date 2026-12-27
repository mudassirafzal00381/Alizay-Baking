// The cake that was put together on the first page, for the form of custom cakes.
// It stays in this tab only, and never in the address: it can hold a child's name.
import { useSyncExternalStore } from 'react';

const KEY = 'alizay_wish';
export const rememberWish = (text) => { try { sessionStorage.setItem(KEY, text); } catch { /* private window: the form stays empty */ } };
export const forgetWish = () => { try { sessionStorage.removeItem(KEY); } catch { /* nothing was kept */ } };
const read = () => { try { return sessionStorage.getItem(KEY) || ''; } catch { return ''; } };
export const useWish = () => useSyncExternalStore(() => () => {}, read, () => '');
