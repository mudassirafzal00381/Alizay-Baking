'use client';
import { useState } from 'react';
import { sendCode } from './account';

// Guests confirm their mobile number once per browser, so that nobody orders in another person's name
export const usePhoneCheck = (place) => {
  const [sent, setSent] = useState(null); // { phone, check }
  const [code, setCode] = useState('');
  return {
    code,
    setCode,
    sentTo: sent?.phone || '',
    forget: () => { setSent(null); setCode(''); },
    send: async (phone) => { setCode(''); setSent({ phone, check: await sendCode(phone, place) }); },
    confirm: async () => {
      if (!/^\d{6}$/.test(code.trim())) throw new Error('Please enter the 6 numbers from the SMS.');
      const user = await sent.check(code.trim());
      setSent(null);
      return user;
    },
  };
};
