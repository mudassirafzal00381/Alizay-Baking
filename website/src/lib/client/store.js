'use client';
// Something kept in this browser, the same in every tab. The page is first drawn on the
// server, where it is empty; `useStored` says so with `undefined` until the browser has read it.
import { useSyncExternalStore } from 'react';

const listeners = new Map();
const memory = new Map(); // when the browser refuses to save (private window, full)
const parsed = new Map(); // text -> value, so that React sees the same object twice

// `area`: 'localStorage' stays, 'sessionStorage' ends with this tab
const readText = (key, area) => {
  if (memory.has(key)) return memory.get(key);
  try { return window[area].getItem(key) ?? ''; } catch { return ''; }
};
export const readStored = (key, fallback, area = 'localStorage') => {
  const text = readText(key, area);
  const known = parsed.get(key);
  if (known && known.text === text) return known.value;
  let value = fallback;
  try { if (text) value = JSON.parse(text); } catch { /* damaged: start again */ }
  parsed.set(key, { text, value });
  return value;
};
export const writeStored = (key, value, area = 'localStorage') => {
  const text = value === undefined ? '' : JSON.stringify(value);
  try {
    if (text) window[area].setItem(key, text); else window[area].removeItem(key);
    memory.delete(key);
  } catch {
    memory.set(key, text);
  }
  listeners.get(key)?.forEach((listen) => listen());
};
const subscribe = (key) => (listen) => {
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key).add(listen);
  const other = (event) => { if (event.key === key || event.key === null) listen(); };
  window.addEventListener('storage', other);
  return () => { listeners.get(key).delete(listen); window.removeEventListener('storage', other); };
};
export const createStore = (key, fallback, area) => {
  const watch = subscribe(key);
  const read = () => readStored(key, fallback, area);
  return {
    read,
    write: (value) => writeStored(key, value, area),
    use: () => useSyncExternalStore(watch, read, () => undefined),
  };
};
