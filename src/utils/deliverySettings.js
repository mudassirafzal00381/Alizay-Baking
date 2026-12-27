import { MAX_LEAD } from '../../customer-app/src/utils/delivery.js';

const isEmpty = (value) => [undefined, null, ''].includes(value);
const whole = (value) => (isEmpty(value) ? 0 : Number(value));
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
  const deliverySlots = [];
  for (const { from, to, limit } of form.deliverySlots) {
    if (!from || !to) return { problem: 'Every time slot needs a start and an end.' };
    if (from >= to) return { problem: `The time slot ${from} to ${to} must end after it starts.` };
    if (deliverySlots.some((other) => from < other.to && to > other.from)) return { problem: `The time slot ${from} to ${to} overlaps with another one.` };
    if (!isAmount(limit, 1000)) return { problem: 'The most orders of a time slot must be a whole number, or empty.' };
    deliverySlots.push({ from, to, limit: whole(limit) });
  }
  if (!isLeadTime(form.customLeadHours)) return { problem: `The preparation time must be a whole number from 0 to ${MAX_LEAD} hours.` };
  return { data: { deliveryZones, deliverySlots, customLeadHours: isEmpty(form.customLeadHours) ? '' : whole(form.customLeadHours) } };
};
