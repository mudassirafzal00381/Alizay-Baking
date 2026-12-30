import { MAX_DAYS, MAX_LEAD, USUAL } from '../../customer-app/src/utils/delivery.js';

const isEmpty = (value) => [undefined, null, ''].includes(value);
const whole = (value) => (isEmpty(value) ? 0 : Number(value));
const numberOrEmpty = (value) => (isEmpty(value) ? '' : Number(value)); // empty: the usual value
const isAmount = (value, max = 100000) => Number.isInteger(whole(value)) && whole(value) >= 0 && whole(value) <= max;

export const isLeadTime = (value) => isAmount(value, MAX_LEAD);

// Check areas, slots and preparation time, and prepare them for saving
export const prepareDelivery = (form) => {
  const deliveryZones = [];
  for (const zone of form.deliveryZones) {
    const name = String(zone.name || '').trim();
    if (!name) return { problem: 'Every delivery area needs a name.' };
    if (deliveryZones.some((other) => other.name.toLowerCase() === name.toLowerCase())) return { problem: `The delivery area "${name}" is in the list twice.` };
    // An empty charge would be free delivery by mistake
    if (isEmpty(zone.fee) || !isAmount(zone.fee)) return { problem: `Please enter the charges for "${name}" in whole rupees. 0 means free.` };
    if (!isAmount(zone.freeAbove, 10000000)) return { problem: `Please enter from which amount delivery to "${name}" is free, in whole rupees, or leave it empty.` };
    deliveryZones.push({ name, fee: whole(zone.fee), freeAbove: whole(zone.freeAbove) });
  }
  if (!isAmount(form.deliveryFee)) return { problem: 'Please enter the delivery charge in whole rupees, or leave it empty.' };
  if (!isAmount(form.deliveryFreeAbove, 10000000)) return { problem: 'Please enter from which amount delivery is free, in whole rupees, or leave it empty.' };
  const deliverySlots = [];
  for (const { from, to, limit } of form.deliverySlots) {
    if (!from || !to) return { problem: 'Every time slot needs a start and an end.' };
    if (from >= to) return { problem: `The time slot ${from} to ${to} must end after it starts.` };
    if (deliverySlots.some((other) => from < other.to && to > other.from)) return { problem: `The time slot ${from} to ${to} overlaps with another one.` };
    if (!isAmount(limit, 1000)) return { problem: 'The most orders of a time slot must be a whole number, or empty.' };
    deliverySlots.push({ from, to, limit: whole(limit) });
  }
  const hours = ['defaultLeadHours', 'weddingLeadHours', 'customLeadHours'];
  if (hours.some((key) => !isLeadTime(form[key]))) return { problem: `The preparation time must be a whole number from 0 to ${MAX_LEAD} hours.` };
  if (!isEmpty(form.customLeadHours) && whole(form.customLeadHours) < USUAL.customLead) return { problem: `Custom cakes need at least ${USUAL.customLead} hours.` };
  const days = ['orderDays', 'eventDays'];
  if (days.some((key) => !isEmpty(form[key]) && (!isAmount(form[key], MAX_DAYS) || whole(form[key]) < 1))) return { problem: `How many days ahead customers can order must be a whole number from 1 to ${MAX_DAYS}.` };
  if (!isAmount(form.maxOrdersPerDay, 1000)) return { problem: 'The most orders per day must be a whole number, or empty for no limit.' };
  const closedDates = [];
  for (const { date, reason } of form.closedDates || []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return { problem: 'Every closed day needs a date.' };
    if (closedDates.some((other) => other.date === date)) return { problem: `The closed day ${date} is in the list twice.` };
    closedDates.push({ date, reason: String(reason || '').trim() });
  }
  closedDates.sort((a, b) => a.date.localeCompare(b.date));
  const numbers = Object.fromEntries([...hours, ...days, 'maxOrdersPerDay', 'deliveryFee', 'deliveryFreeAbove'].map((key) => [key, numberOrEmpty(form[key])]));
  return { data: { deliveryZones, deliverySlots, closedDates, ...numbers } };
};
