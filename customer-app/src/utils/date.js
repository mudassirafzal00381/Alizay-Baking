// Date helpers. `toISOString()` gives the UTC day, which is yesterday in
// Pakistan between midnight and 5 am, so days are always built from local time.

const pad = (n) => String(n).padStart(2, '0');

// Local calendar day as YYYY-MM-DD
export const toLocalDateString = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// Next `count` days for the checkout date picker
export const buildDateOptions = (count = 7, now = new Date()) =>
  Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const dayName = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short' });
    const dayOfMonth = i < 7 ? d.getDate() : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    return { id: `date_${i}`, label: `${dayName}\n${dayOfMonth}`, fullDate: toLocalDateString(d) };
  });

// Firestore timestamp, Date, ISO text or number -> Date (null if not a date)
export const toDate = (value) => {
  if (!value) return null;
  const date = value.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

// "Just now", "5 mins ago", "Yesterday", "Mon", "12 Mar 2026"
export const formatTimeAgo = (value, now = new Date()) => {
  const date = toDate(value);
  if (!date) return '';
  const mins = Math.floor((now - date) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} ${mins === 1 ? 'min' : 'mins'} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return date.toLocaleDateString('en-US', { weekday: 'short' });
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};
