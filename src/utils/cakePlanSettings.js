import { MAX_TIERS, USUAL_PLAN } from '../../customer-app/src/utils/cakePlan.js';

const filled = (value) => String(value ?? '').trim();
// What the fields show: the saved values, or what is used while nothing is saved
export const planFields = (settings) => ({
  servingsFrom: settings.servingsFrom ?? USUAL_PLAN.from,
  servingsTo: settings.servingsTo ?? USUAL_PLAN.to,
  tierPounds: Array.isArray(settings.tierPounds) && settings.tierPounds.length === MAX_TIERS - 1 ? settings.tierPounds : USUAL_PLAN.tierPounds,
});

// { problem } or { data } for the part "Custom Cake Calculator" of Settings
export const prepareCakePlan = (form) => {
  const { servingsFrom, servingsTo, tierPounds } = planFields(form);
  const [from, to] = [Number(filled(servingsFrom)), Number(filled(servingsTo))];
  if (!(from > 0) || !(to >= from) || to > 50) return { problem: 'Please enter for how many people one pound is enough, for example from 4 to 6.' };
  const pounds = tierPounds.map((value) => Number(filled(value)));
  if (pounds.some((value, i) => !(value > (pounds[i - 1] || 0)))) return { problem: 'More tiers need more weight. Please enter rising numbers, for example 6, 12 and 25 lb.' };
  const extra = filled(form.extraTierPrice) === '' ? 0 : Number(form.extraTierPrice);
  if (!Number.isInteger(extra) || extra < 0) return { problem: 'Please enter the price of one more tier in whole rupees, or leave it empty.' };
  const within = filled(form.replyWithin) === '' ? 0 : Number(form.replyWithin);
  if (!Number.isInteger(within) || within < 0 || within > 72) return { problem: 'Please enter the hours for an answer as a whole number up to 72, or leave it empty.' };
  return { data: { servingsFrom: from, servingsTo: to, tierPounds: pounds, extraTierPrice: extra, replyWithin: within, showEstimate: form.showEstimate === true, eventContact: filled(form.eventContact) } };
};
