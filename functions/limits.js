// Small helpers that several functions share.

// SHA-256 with the built-in web version, because the page crawler runs these files in a browser
const fingerprint = async (what) => [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(what)))]
  .map((byte) => byte.toString(16).padStart(2, '0')).join('');

// Counts in a document with an end: { count, until, expireAt }. `expireAt` lets Firestore delete it.
const readCount = async (tx, ref, now, length) => {
  const snap = await tx.get(ref);
  const saved = snap.exists ? snap.data() : null;
  return saved && saved.until > now ? { count: saved.count, until: saved.until } : { count: 0, until: now + length };
};
const addOne = (tx, ref, { count, until }) => tx.set(ref, { count: count + 1, until, expireAt: new Date(until) });

module.exports = { addOne, fingerprint, readCount };
