// Dates and hours a customer can choose, always in the bakery's own time (Pakistan is UTC+5)
import { toLocalDateString } from '../../../customer-app/src/utils/date.js';
import { closedOn, daysAhead, hoursNeeded, isTooSoon, MAX_DAYS, readTime, slotsOf } from '../../../customer-app/src/utils/delivery.js';
import { clock, isTime } from './contact.js';
import { longDate } from './format.js';

const bakeryNow = (now) => {
  const there = new Date(now.getTime() + 5 * 3600000);
  return new Date(there.getUTCFullYear(), there.getUTCMonth(), there.getUTCDate(), there.getUTCHours(), there.getUTCMinutes());
};

// `from` 0 is today, 1 is tomorrow
export const dayChoices = (count = 7, from = 0, now = new Date()) => {
  const today = bakeryNow(now);
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + from + i);
    const name = from + i === 0 ? 'Today' : from + i === 1 ? 'Tomorrow' : date.toLocaleDateString('en-GB', { weekday: 'long' });
    return { value: toLocalDateString(date), label: `${name}, ${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`, today: from + i === 0 };
  });
};

// Whole hours between opening and closing; today only the hours that have not started
export const hourChoices = (settings, today, now = new Date()) => {
  const [openHour, openMinute] = (isTime(settings?.openTime) ? settings.openTime : '09:00').split(':').map(Number);
  const start = openMinute > 0 ? openHour + 1 : openHour; // open from 9:30: the first whole hour is 10
  const close = isTime(settings?.closeTime) ? settings.closeTime : '21:00';
  let end = Number(close.slice(0, 2));
  if (end <= start) end = 24; // open until midnight or later
  const hour = bakeryNow(now).getHours();
  return Array.from({ length: end - start }, (_, i) => start + i)
    .filter((h) => !today || h > hour)
    .map((h) => `${clock(`${h}:00`)} - ${clock(`${(h + 1) % 24}:00`)}`);
};

// What a customer can choose on a day: the bakery's own time slots, or else every open hour.
// `hours` is how long the order needs, `full` the slots that have no place left.
// The server checks all of it again.
export const timeChoices = (settings, day, hours = 0, full = [], now = new Date()) => {
  const slots = slotsOf(settings);
  const all = slots.length > 0
    ? slots.map(({ id, from, label }) => ({ value: id, label, from, slot: true }))
    : hourChoices(settings, day.today, now).map((label) => ({ value: label, label, from: readTime(label), slot: false }));
  return all.map(({ from, ...choice }) => {
    const over = isTooSoon(day.value, from, 0.0001, now);
    const note = over ? 'over' : isTooSoon(day.value, from, hours, now) ? 'too soon' : full.includes(choice.value) ? 'full' : '';
    return { ...choice, note };
  });
};

// All days up to the last one that can be booked. `note` says why a day cannot be chosen.
// `lines`: { product, custom }, `full`: days that have the most orders already.
export const dayOptions = (settings, lines, full = [], now = new Date()) => {
  const hours = hoursNeeded(settings, lines);
  return dayChoices(daysAhead(settings, lines) + 1, 0, now).map((day) => {
    const closed = closedOn(settings, day.value);
    const note = closed ? `closed${closed.reason ? `: ${closed.reason}` : ''}`
      : full.includes(day.value) ? 'fully booked'
        : timeChoices(settings, day, hours, [], now).every((time) => time.note) ? 'too soon' : '';
    return { ...day, note };
  });
};

// Until when somebody has to order for the next possible day: { time: '8:00 PM today', day: 'Thursday, 31 December' }
export const orderBy = (settings, hours, full = [], now = new Date()) => {
  const slots = slotsOf(settings);
  const starts = (slots.length > 0 ? slots.map((slot) => slot.from) : hourChoices(settings, false, now).map(readTime)).sort();
  const last = starts[starts.length - 1];
  if (!last) return null;
  for (let i = 0; i <= MAX_DAYS; i += 1) {
    const [day] = dayChoices(1, i, now);
    if (closedOn(settings, day.value) || full.includes(day.value) || isTooSoon(day.value, last, hours || 0.0001, now)) continue;
    const until = new Date(Date.parse(`${day.value}T${last}:00+05:00`) - hours * 3600000 + 5 * 3600000); // bakery time
    const date = until.toISOString().slice(0, 10);
    const name = { [dayChoices(1, 0, now)[0].value]: 'today', [dayChoices(1, 1, now)[0].value]: 'tomorrow' }[date];
    return { time: `${clock(until.toISOString().slice(11, 16))} ${name || `on ${longDate(date)}`}`, day: longDate(day.value) };
  }
  return null;
};
