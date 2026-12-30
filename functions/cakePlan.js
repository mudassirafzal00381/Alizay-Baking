// How much cake for how many people, how many tiers, and what it costs about. One calculation for
// the first page, the custom cake form, the admin panel and the server.
// Keep in step with customer-app/src/utils/cakePlan.js (tests/functions/cakePlan.test.js compares them).
const { toNumber } = require('./orderTotals');

// Used while Settings has nothing else. Servings: the owner's answer of 30 December 2026. The
// weights from which a cake gets 2, 3 and 4 tiers are a proposal the owner can change in Settings.
const USUAL_PLAN = { from: 4, to: 6, tierPounds: [6, 12, 25] };
const MAX_GUESTS = 2000;
const MAX_CUSTOM_POUNDS = 500;
const MAX_TIERS = 4;
const LEAST = 1; // lb

const positive = (value, usual) => (toNumber(value) > 0 ? toNumber(value) : usual);
// People for one pound, from Settings
const servingsOf = (settings) => {
  const from = positive(settings?.servingsFrom, USUAL_PLAN.from);
  return { from, to: Math.max(from, positive(settings?.servingsTo, USUAL_PLAN.to)) };
};
// From how many lb a cake has 2, 3 and 4 tiers
const tierPounds = (settings) => {
  const own = Array.isArray(settings?.tierPounds) ? settings.tierPounds.map(toNumber) : [];
  return own.length === 3 && own.every((pounds, i) => pounds > (own[i - 1] || 0)) ? own : USUAL_PLAN.tierPounds;
};
const leastPounds = (settings, tiers) => (tiers > 1 ? tierPounds(settings)[Math.min(tiers, MAX_TIERS) - 2] : LEAST);
const tiersFor = (settings, pounds) => 1 + tierPounds(settings).filter((least) => pounds >= least).length;
// In half pounds, so that nobody goes without: 9 guests at 4 to 6 people per lb -> 2 lb
const poundsFor = (settings, guests) => {
  const { from, to } = servingsOf(settings);
  return Math.max(LEAST, Math.ceil((guests / ((from + to) / 2)) * 2) / 2);
};

// guests > recommended pounds > suggested tiers. What the customer has chosen wins, but more tiers
// need more cake. `serves`: how many people the weight is enough for.
const planCake = (settings, { guests, pounds, tiers } = {}) => {
  const wanted = guests > 0 ? poundsFor(settings, guests) : LEAST;
  const suggested = tiersFor(settings, pounds > 0 ? pounds : wanted);
  const height = tiers > 0 ? tiers : suggested;
  const weight = pounds > 0 ? pounds : Math.max(wanted, leastPounds(settings, height));
  const { from, to } = servingsOf(settings);
  return {
    pounds: weight,
    tiers: height,
    suggestedTiers: suggested,
    serves: { from: Math.round(from * weight), to: Math.round(to * weight) },
    enough: !(guests > 0) || guests <= Math.round(to * weight),
    stands: weight >= leastPounds(settings, height),
    least: leastPounds(settings, height),
  };
};

// The kinds of cake with a price per lb, from "Custom Cake Pricing" in Settings. "2 Pound Cake" is
// the price of one whole cake and is left out. Empty until the owner has switched the estimate on.
const finishesOf = (settings) => (settings?.showEstimate !== true || !Array.isArray(settings.customPricingTiers) ? [] : settings.customPricingTiers)
  .map((item) => ({ name: String(item?.name || '').trim(), price: Math.round(toNumber(item?.price)) }))
  .filter(({ name, price }) => name && price > 0 && [undefined, 1].includes(Number(/(\d+(?:\.\d+)?)\s*(?:pounds?|lbs?)\b/i.exec(name)?.[1]) || undefined));

// { low, high } for the cake, without delivery. Without a chosen kind: from the cheapest to the
// most expensive one. null: there is nothing to say. Never a promise, the bakery sends the price.
const estimateFor = (settings, { pounds, tiers, finish } = {}) => {
  const all = finishesOf(settings);
  const chosen = all.filter(({ name }) => name === finish);
  const rates = (chosen.length > 0 ? chosen : all).map(({ price }) => price);
  if (rates.length === 0 || !(pounds > 0)) return null;
  const extra = Math.round(Math.max(0, toNumber(settings.extraTierPrice))) * (Math.max(1, tiers || 1) - 1);
  return { low: Math.round(pounds * Math.min(...rates)) + extra, high: Math.round(pounds * Math.max(...rates)) + extra };
};

module.exports = { estimateFor, finishesOf, leastPounds, MAX_CUSTOM_POUNDS, MAX_GUESTS, MAX_TIERS, planCake, poundsFor, servingsOf, tierPounds, tiersFor, USUAL_PLAN };
