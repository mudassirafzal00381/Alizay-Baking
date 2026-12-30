import { clock } from '../../../customer-app/src/utils/delivery.js';
import { areaNames, openingTimes } from '../../../customer-app/src/utils/shopFacts.js';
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

export { clock, openingTimes };
const webLink = (link) => (/^https?:\/\//.test(link || '') ? link : '');
export const socialLinks = (settings) => [['Instagram', webLink(settings.instagram)], ['Facebook', webLink(settings.facebook)], ['TikTok', webLink(settings.tiktok)], ['Google', webLink(settings.googleLink)]].filter(([, link]) => link);
export const isTime = (time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(time || ''));

// Areas with their own charges come first; the plain list is from before Stage 7
export const deliveryAreas = areaNames;
