// Where an order came from. The server decides `source` (see functions/source.js); an order
// typed in by the bakery has source "admin" and a channel. Older orders have nothing: do not guess.
export const SOURCES = {
  website: { label: 'Website', emoji: '🌐', color: '#1d4ed8', background: '#dbeafe' },
  android: { label: 'Android', emoji: '🤖', color: '#15803d', background: '#dcfce7' },
  ios: { label: 'iPhone', emoji: '📱', color: '#334155', background: '#e2e8f0' },
  whatsapp: { label: 'WhatsApp', emoji: '💬', color: '#0f766e', background: '#ccfbf1' },
  phone: { label: 'Phone', emoji: '📞', color: '#7e22ce', background: '#f3e8ff' },
  walk_in: { label: 'Walk-in', emoji: '🏪', color: '#9a3412', background: '#ffedd5' },
  unverified: { label: 'Not verified', emoji: '❔', color: '#92400e', background: '#fef3c7' },
  old: { label: 'Purana order', emoji: '🕰️', color: '#475569', background: '#f1f5f9' },
};
export const CHANNELS = ['whatsapp', 'phone', 'walk_in'];

export const getSourceKey = (order) => {
  if (!order?.source) return 'old';
  const key = order.source === 'admin' ? order.channel : order.source;
  return Object.hasOwn(SOURCES, key || '') ? key : 'unverified';
};

// "Android", or "Android (not verified)" when the server could not check what the app said
export const sourceLabel = (order) => {
  const key = getSourceKey(order);
  const claimed = key === 'unverified' && Object.hasOwn(SOURCES, order.claimedPlatform || '') && SOURCES[order.claimedPlatform];
  return claimed ? `${claimed.label} (not verified)` : SOURCES[key].label;
};
