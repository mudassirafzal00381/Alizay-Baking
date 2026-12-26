// Crashes and errors of the app, for the owner (Settings > Mobile app). Nothing in here says who
// the customer is: no account, no phone number, no address, no internet address.
const PER_DAY = 300; // more reports than this on one day are not saved
const PLATFORMS = ['android', 'ios', 'web'];

const hidePersonal = (value) => value
  .replace(/data:[^\s"')]+/gi, '[file]')
  .replace(/[^\s"'<>()]+@[^\s"'<>()]+/g, '[email]')
  .replace(/https?:\/\/[^\s"')]+/gi, '[link]')
  .replace(/\+?\d[\d\s()-]{5,}\d/g, '[number]')
  // Names of code, like 'props.price', stay; other words in quotes may be something a person typed
  .replace(/(["'`])((?:(?!\1).)+)\1/g, (all, _quote, inside) => (/^[\w$.[\]]+$/.test(inside) ? all : '[text]'));
const clean = (value, max) => (typeof value === 'string' ? hidePersonal(value.slice(0, max * 4)).trim().slice(0, max) : '');
const day = (now) => now.toISOString().slice(0, 10);

const createProblemApi = ({ db, FieldValue, HttpsError, clock = () => new Date() }) => {
  const hash = async (what) => [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(what)))]
    .slice(0, 12).map((byte) => byte.toString(16).padStart(2, '0')).join('');

  // The same problem on many phones is one line with a count
  const reportProblem = async (data) => {
    const message = clean(data?.message, 300);
    if (!message || !PLATFORMS.includes(data.platform)) throw new HttpsError('invalid-argument', 'This report could not be read.');
    const version = typeof data.version === 'string' && /^\d{1,4}(\.\d{1,4}){0,2}$/.test(data.version) ? data.version : '';
    // Only the names of the functions: positions in the code look like phone numbers
    const place = (Array.isArray(data.place) ? data.place : []).filter((name) => typeof name === 'string' && /^[\w$.<>]{1,60}$/.test(name)).slice(0, 6).join(' < ');
    const now = clock();
    const ref = db.collection('appProblems').doc(await hash(`${data.platform} ${message} ${place}`));
    const limitRef = db.collection('appProblemLimits').doc(day(now));
    return db.runTransaction(async (tx) => {
      const [saved, limit] = [await tx.get(ref), await tx.get(limitRef)];
      const today = limit.exists ? limit.data().count : 0;
      if (today >= PER_DAY) return { saved: false };
      const stamp = FieldValue.serverTimestamp();
      tx.set(limitRef, { count: today + 1, expireAt: new Date(now.getTime() + 2 * 86400000) });
      const latest = { version, fatal: data.fatal === true, lastSeen: stamp };
      if (saved.exists) tx.update(ref, { ...latest, count: FieldValue.increment(1) });
      else tx.create(ref, { message, place, platform: data.platform, ...latest, count: 1, firstSeen: stamp });
      return { saved: true };
    });
  };
  return { reportProblem };
};

module.exports = { createProblemApi, hidePersonal };
