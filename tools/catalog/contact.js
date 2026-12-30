// Phase 3 of the website plan: the contact details as the owner confirmed them on
// 30 December 2026. One number for calls and WhatsApp. The links are the bakery's own, without
// the part that says who shared them. Everything else in Settings stays as it is.
export const CONTACT = {
  phone: '03061919029', whatsapp: '03061919029', email: 'aleezaybaking@gmail.com',
  address: 'Qinwan Chowk, Near Khan Trust Plaza, Muzaffargarh',
  instagram: 'https://www.instagram.com/alizay_baking', facebook: 'https://www.facebook.com/alizaybaking', tiktok: 'https://www.tiktok.com/@alizay_baking',
};
export const contactChanges = (saved, id) => (id === 'global' ? Object.fromEntries(Object.entries(CONTACT).filter(([key, value]) => saved[key] !== value)) : {});
export const CONTACT_RULES = { settings: contactChanges };
