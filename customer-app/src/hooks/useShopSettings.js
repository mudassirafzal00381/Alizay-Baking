// The bakery's own details from the admin panel (settings/global), live: phone numbers,
// official payment accounts and the rules for an advance.
import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';

export const useShopSettings = () => {
  const [settings, setSettings] = useState({});
  useEffect(() => onSnapshot(doc(db, 'settings', 'global'), (saved) => setSettings(saved.data() || {}),
    (error) => console.warn('Could not load shop settings:', error?.message)), []);
  return settings;
};
