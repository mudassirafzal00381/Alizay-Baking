// Pakistani mobile numbers: 03XXXXXXXXX (also typed as 03XX-XXXXXXX or +92 3XX XXXXXXX).
// Returns the 11-digit form, or null when the number is not valid.
export const normalizePhone = (input) => {
  const text = String(input || '').trim();
  if (!/^\+?[\d\s()-]+$/.test(text)) return null;
  let digits = text.replace(/\D/g, '');
  if (digits.startsWith('0092')) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith('92') && digits.length === 12) digits = `0${digits.slice(2)}`;
  return /^03\d{9}$/.test(digits) ? digits : null;
};

export const PHONE_ERROR = 'Enter a valid mobile number, e.g. 0300-1234567';
