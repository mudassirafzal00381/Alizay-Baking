// Chat messages, reviews and favourites are saved directly by the app. An account that writes far
// more than a person can is stopped for an hour: firestore.rules reads `muted/{uid}`.
const { addOne, readCount } = require('./limits');

const HOUR = 3600000;
const PER_HOUR = 120;

const createSpamGuard = ({ db, tellOwners, clock = () => new Date() }) => {
  const countWrite = async (uid) => {
    if (!uid || typeof uid !== 'string' || ['guest', 'deleted', 'admin'].includes(uid)) return false;
    const now = clock().getTime();
    const ref = db.collection('writeCounts').doc(uid);
    const count = await db.runTransaction(async (tx) => {
      const saved = await readCount(tx, ref, now, HOUR);
      addOne(tx, ref, saved);
      if (saved.count + 1 > PER_HOUR) {
        const until = new Date(now + HOUR);
        tx.set(db.collection('muted').doc(uid), { until, expireAt: until });
      }
      return saved.count + 1;
    });
    if (count === PER_HOUR + 1) await tellOwners(uid, count);
    return count > PER_HOUR;
  };
  return { countWrite };
};

module.exports = { createSpamGuard, PER_HOUR };
