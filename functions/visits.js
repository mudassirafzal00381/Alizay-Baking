// How many people visit, look at a product, open the cart and start the checkout. Only daily
// counts are kept: no name, number, address, device or cookie. Orders are counted from the orders.
const { bakeryDay } = require('./orders');

const STEPS = ['visit', 'product', 'cart', 'checkout'];
const PLATFORMS = ['website', 'android', 'ios'];
// Where a visitor came from (utm_source in a link). A fixed list, so that nobody can fill the database.
const PLACES = ['google', 'instagram', 'facebook', 'tiktok', 'whatsapp', 'box', 'other', 'direct'];
const MOST_PER_DAY = 200000; // somebody is playing with the counter

const createVisitApi = ({ db, FieldValue, HttpsError, clock = () => new Date() }) => {
  const refuse = () => { throw new HttpsError('invalid-argument', 'This could not be counted.'); };

  const countStep = async (data) => {
    if (!data || typeof data !== 'object' || Object.keys(data).some((key) => !['step', 'platform', 'place'].includes(key))) refuse();
    const { step, platform, place = 'direct' } = data;
    if (!STEPS.includes(step) || !PLATFORMS.includes(platform) || !PLACES.includes(place)) refuse();
    const ref = db.collection('visitCounts').doc(bakeryDay(clock()));
    return db.runTransaction(async (tx) => {
      const saved = (await tx.get(ref)).data() || {};
      if ((saved.total || 0) >= MOST_PER_DAY) return { counted: false };
      const one = FieldValue.increment(1);
      // Flat names, so that a field can be raised without reading the rest
      tx.set(ref, { total: one, [`${platform}_${step}`]: one, [`${place}_${step}`]: one }, { merge: true });
      return { counted: true };
    });
  };
  return { countStep };
};

module.exports = { createVisitApi, PLACES, STEPS };
