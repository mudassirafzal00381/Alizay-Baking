// Where a visitor came from, out of the utm_source of a link. The same fixed list as in
// functions/visits.js. The website and the admin panel use it.
export const PLACES = { google: 'Google', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', whatsapp: 'WhatsApp', box: 'QR code on the box', other: 'Other links', direct: 'Direct or app' };
const NAMES = { ig: 'instagram', fb: 'facebook', meta: 'facebook', gbp: 'google', gmb: 'google', wa: 'whatsapp', qr: 'box', card: 'box' };

export const placeOf = (source) => {
  const name = String(source || '').trim().toLowerCase();
  if (!name) return 'direct';
  if (Object.hasOwn(NAMES, name)) return NAMES[name];
  return Object.keys(PLACES).find((place) => name.startsWith(place)) || 'other';
};
