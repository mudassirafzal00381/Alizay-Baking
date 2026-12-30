// Looks after the bakery every 15 minutes and tells the owners when something is wrong: the website
// is down, orders or payments fail, the app has many errors, the backup is missing. Google's own
// checks (docs/GO_LIVE.md) stay necessary: this one cannot speak when the functions themselves stand still.
const { bakeryDay } = require('./orders');
const { toNumber } = require('./orderTotals');

const HOUR = 3600000;
const LIMITS = {
  backupAge: 30 * HOUR, // a daily backup, with some time to finish
  waiting: 2 * HOUR, // an order that nobody has opened
  refund: 24 * HOUR, // money of a cancelled order
  appErrors: 20, // in one day
  visits: 3000, visitsTimes: 5, // more than both: much more than usual
};
// Told also at night. Everything else waits until the morning.
const URGENT = ['website', 'orders', 'payments'];
const isDay = (now) => { const hour = (now.getUTCHours() + 5) % 24; return hour >= 9 && hour < 22; };
const timeOf = (value) => (value?.toMillis ? value.toMillis() : new Date(value ?? NaN).getTime());

// `listBackups` answers [{ database, state, snapshotTime }]; `tellOwners` is in team.js
const createWatch = ({ db, FieldValue, HttpsError, tellOwners, listBackups, siteUrl = '', request = (...all) => fetch(...all), pause = (ms) => new Promise((done) => { setTimeout(done, ms); }), clock = () => new Date() }) => {
  const watch = db.collection('watch');
  const failuresOf = (now) => watch.doc(`failures_${bakeryDay(now)}`);

  // Around a function: counts what broke. A refusal ("this slot is full") is no failure.
  const guard = (kind, work) => async (data, context) => {
    try { return await work(data, context); } catch (error) {
      if (!(error instanceof HttpsError)) {
        console.error(`${kind} failed:`, error);
        await failuresOf(clock()).set({ [kind]: FieldValue.increment(1) }, { merge: true }).catch((second) => console.error('The failure was not counted:', second));
      }
      throw error;
    }
  };

  const websiteWorks = async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (attempt) await pause(10000); // one lost connection is no alarm
      try { if ((await request(siteUrl, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'BakeryWatch' } })).ok) return true; } catch { /* try again */ }
    }
    return false;
  };
  const failed = (kind, what) => async (now) => {
    const count = toNumber((await failuresOf(now).get()).data()?.[kind]);
    return count ? { ok: false, text: `${what} failed ${count} time${count === 1 ? '' : 's'} today because of a fault in the system.` } : { ok: true, text: `No ${what.toLowerCase()} failed today.` };
  };

  const checks = {
    website: async () => {
      if (!siteUrl) return { ok: null, text: 'The address of the website is not set yet.' };
      return await websiteWorks() ? { ok: true, text: 'The website opens.' } : { ok: false, text: 'The website does not open. Customers cannot order there.' };
    },
    orders: failed('orders', 'Orders'),
    payments: failed('payments', 'Saving payments'),
  };
  // Once an hour is enough, and keeps the reads low
  const hourly = {
    waiting: async (now) => {
      const lists = await Promise.all(['placed', 'awaiting_confirmation', 'waiting_for_approval'].map((status) => db.collection('orders').where('status', '==', status).get()));
      const late = lists.flatMap(({ docs }) => docs.map((saved) => saved.data())).filter((order) => {
        const age = now.getTime() - timeOf(order.createdAt);
        return !order.openedAt && age > LIMITS.waiting && age < 14 * 24 * HOUR; // older ones are forgotten tests
      });
      return late.length ? { ok: false, text: `${late.length} new order${late.length === 1 ? ' was' : 's were'} not opened for more than 2 hours.` } : { ok: true, text: 'No new order is waiting for long.' };
    },
    refunds: async (now) => {
      const lists = await Promise.all(['cancelled', 'rejected'].map((status) => db.collection('orders').where('status', '==', status).where('moneyHeld', '>', 0).get()));
      const open = lists.flatMap(({ docs }) => docs.map((saved) => saved.data())).filter((order) => now.getTime() - timeOf(order.updatedAt) > LIMITS.refund);
      return open.length ? { ok: false, text: `Money of ${open.length} cancelled order${open.length === 1 ? '' : 's'} was not given back yet (${open.slice(0, 3).map((order) => order.orderNumber).join(', ')}).` } : { ok: true, text: 'No refund is waiting.' };
    },
    app: async (now) => {
      const count = toNumber((await db.collection('appProblemLimits').doc(now.toISOString().slice(0, 10)).get()).data()?.count);
      return count >= LIMITS.appErrors ? { ok: false, text: `The app reported ${count} errors today. See Settings, Mobile App.` } : { ok: true, text: 'The app has few or no errors today.' };
    },
    visits: async (now) => {
      const [today, ...before] = await Promise.all(Array.from({ length: 8 }, async (_, i) => toNumber((await db.collection('visitCounts').doc(bakeryDay(now, -i)).get()).data()?.total)));
      const usual = before.reduce((sum, count) => sum + count, 0) / before.length;
      return today > LIMITS.visits && today > usual * LIMITS.visitsTimes
        ? { ok: false, text: `Much more traffic than usual today (${today}). This can cost money: please look at Billing.` } : { ok: true, text: 'Traffic is as usual.' };
    },
    backup: async (now, state) => {
      let newest = toNumber(state.lastBackup);
      try {
        const times = (await listBackups()).filter((backup) => backup.state === 'READY' && String(backup.database).endsWith('/(default)')).map((backup) => timeOf(backup.snapshotTime));
        newest = Math.max(newest, ...times);
      } catch (error) { console.error('The backups could not be read:', error); } // counts as missing when it stays so
      return { ok: newest > now.getTime() - LIMITS.backupAge, lastBackup: newest, text: newest ? `Last backup seen: ${bakeryDay(new Date(newest))}.` : 'No backup of the database was found.' };
    },
  };

  const lookAfter = async () => {
    const now = clock();
    const today = bakeryDay(now);
    const state = (await watch.doc('state').get()).data() || {};
    const results = { ...state.checks };
    const [told, news] = [{ ...state.told }, []];
    let { lastBackup = 0 } = state;
    // The hourly part also runs when it was missed
    const isFull = now.getTime() - toNumber(state.fullAt) > HOUR - 5 * 60000;
    await Promise.all(Object.entries({ ...checks, ...(isFull ? hourly : {}) }).map(async ([name, check]) => {
      try {
        const { lastBackup: seen, ...result } = await check(now, state);
        results[name] = result;
        if (seen) lastBackup = seen;
      } catch (error) {
        console.error(`Check "${name}" did not work:`, error);
        results[name] = { ok: null, text: 'This could not be checked just now.' };
      }
    }));
    for (const [name, { ok, text }] of Object.entries(results)) {
      // Once a day for the same trouble, and again when it came back
      if (ok === false && told[name] !== today && (URGENT.includes(name) || isDay(now))) {
        news.push([name, 'Please check: Alizay Baking', text]);
        told[name] = today;
      } else if (ok === true && told[name]) {
        if (name === 'website') news.push([name, 'The website works again', text]);
        delete told[name];
      }
    }
    // Written after the messages: when they fail, the next round tries again
    for (const [name, title, text] of news) await tellOwners(`watch_${name}_${now.getTime()}`, { type: 'watch', title }, text);
    await watch.doc('state').set({ checks: results, told, lastBackup, fullAt: isFull ? now.getTime() : state.fullAt, at: FieldValue.serverTimestamp() });
    return results;
  };

  return { guard, lookAfter };
};

module.exports = { createWatch };
