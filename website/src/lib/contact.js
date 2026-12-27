import { areasOf } from '../../../customer-app/src/utils/delivery.js';
import { normalizePhone } from '../../../customer-app/src/utils/validation.js';

// 0300-1234567 -> 923001234567, the form that wa.me and tel: links need
export const international = (phone) => {
  const mobile = normalizePhone(phone);
  return mobile ? `92${mobile.slice(1)}` : String(phone || '').replace(/\D/g, '').replace(/^00/, '');
};
export const whatsappLink = (settings, message = '') => {
  const number = international(settings?.whatsapp);
  return number ? `https://wa.me/${number}${message ? `?text=${encodeURIComponent(message)}` : ''}` : '';
};
export const telLink = (phone) => { const number = international(phone); return number ? `tel:+${number}` : ''; };

// "21:00" -> "9:00 PM"
export const clock = (time) => {
  const [hours, minutes] = String(time).split(':').map(Number);
  return `${hours % 12 || 12}:${String(minutes || 0).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
};
export const isTime = (time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(time || ''));
export const openingTimes = ({ openTime, closeTime } = {}) => (isTime(openTime) && isTime(closeTime) ? `${clock(openTime)} to ${clock(closeTime)}, every day` : '');

// Areas with their own charges come first; the plain list is from before Stage 7
export const deliveryAreas = (settings) => (areasOf(settings).length > 0 ? areasOf(settings).map(({ name }) => name) : String(settings?.deliveryAreas || '').split(/[\n,]/).map((area) => area.trim()).filter(Boolean));
