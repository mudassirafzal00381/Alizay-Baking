// Dates and hours a customer can choose, always in the bakery's own time (Pakistan is UTC+5)
import { toLocalDateString } from '../../../customer-app/src/utils/date.js';
import { clock, isTime } from './contact.js';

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
  const start = Number((isTime(settings?.openTime) ? settings.openTime : '09:00').slice(0, 2));
  const close = isTime(settings?.closeTime) ? settings.closeTime : '21:00';
  let end = Number(close.slice(0, 2));
  if (end <= start) end = 24; // open until midnight or later
  const hour = bakeryNow(now).getHours();
  return Array.from({ length: end - start }, (_, i) => start + i)
    .filter((h) => !today || h > hour)
    .map((h) => `${clock(`${h}:00`)} - ${clock(`${(h + 1) % 24}:00`)}`);
};
