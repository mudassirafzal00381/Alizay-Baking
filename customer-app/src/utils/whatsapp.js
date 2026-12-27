// Opens a WhatsApp chat with the bakery. The number comes from Settings in the admin panel.
import { Linking } from 'react-native';
import { showAlert } from './dialog';
import { normalizePhone } from './validation';

export const whatsappUrl = (settings, message = '') => {
  const saved = String(settings?.whatsapp || '').trim();
  if (/^https?:\/\//.test(saved)) return saved;
  const mobile = normalizePhone(saved);
  const number = mobile ? `92${mobile.slice(1)}` : saved.replace(/\D/g, '').replace(/^00/, '');
  return number ? `https://wa.me/${number}${message ? `?text=${encodeURIComponent(message)}` : ''}` : '';
};

export const openWhatsApp = async (settings, message) => {
  try {
    await Linking.openURL(whatsappUrl(settings, message));
  } catch {
    showAlert('Notice', 'Unable to open whatsapp.');
  }
};
