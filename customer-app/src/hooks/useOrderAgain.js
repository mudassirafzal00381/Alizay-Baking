// Puts the things of an old order into the cart and opens it
import { useRef, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import Toast from 'react-native-toast-message';
import { useCart } from '../context/CartContext';
import { findAgain } from '../utils/reorder';

export const useOrderAgain = () => {
  const navigation = useNavigation();
  const { addToCart } = useCart();
  const [isAdding, setIsAdding] = useState(false);
  const busy = useRef(false);

  const orderAgain = async (order) => {
    if (busy.current) return;
    busy.current = true;
    setIsAdding(true);
    try {
      const { lines, missing } = await findAgain(order);
      if (lines.length === 0) {
        Toast.show({ type: 'error', text1: 'Not available', text2: 'These items are not on the menu right now, or could not be loaded.' });
        return;
      }
      lines.forEach(({ product, customization, quantity }) => addToCart(product, customization, quantity, { silent: true }));
      Toast.show(missing.length > 0
        ? { type: 'info', text1: 'Added to Cart', text2: `Not available now: ${missing.join(', ')}` }
        : { type: 'success', text1: 'Added to Cart', text2: "With today's prices. Please check the cart." });
      navigation.navigate('MainTabs', { screen: 'CartTab' });
    } finally {
      busy.current = false;
      setIsAdding(false);
    }
  };
  return { orderAgain, isAdding };
};
