import { useQuery } from '@tanstack/react-query';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase/config';

const fetchShop = async () => (await getDoc(doc(db, 'settings', 'global'))).data() || {};
// What the owner has saved in Settings, for forms and messages
export const useShop = () => useQuery({ queryKey: ['order_shop'], queryFn: fetchShop });
