// Hook to save and load up 
//  6 recently viewed products on phone
// clear


import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { STORAGE_KEYS, loadUserList, saveUserList } from '../utils/userStorage';

// Max saved items
const MAX_ITEMS = 6;

// Every open screen using this hook shows the same list
const listeners = new Set();
const publish = (uid, list) => listeners.forEach(listener => listener(uid, list));

// Photos saved as text are large and would fill the phone storage
const toSavedProduct = (product) => ({
  ...product,
  image: String(product.image || '').startsWith('data:') ? null : (product.image || null),
});

// Manage recently viewed products list
export const useRecentlyViewed = () => {
  const { currentUser } = useAuth();
  const uid = currentUser?.uid || null;

  // Saved recently viewed products state
  const [recentlyViewed, setRecentlyViewed] = useState([]);

  // Load saved products and follow changes made on other screens
  useEffect(() => {
    let active = true;
    const listener = (changedUid, list) => {
      if (changedUid === uid) setRecentlyViewed(list);
    };
    listeners.add(listener);
    loadUserList(STORAGE_KEYS.recentlyViewed, uid)
      .then(list => { if (active) setRecentlyViewed(list); })
      .catch(error => console.error('Error loading recently viewed:', error));
    return () => {
      active = false;
      listeners.delete(listener);
    };
  }, [uid]);

  // Add a product to the top of the recent list
  const addToRecentlyViewed = async (product) => {
    if (!product?.id) return;
    try {
      const current = await loadUserList(STORAGE_KEYS.recentlyViewed, uid);
      const updated = [toSavedProduct(product), ...current.filter(item => item.id !== product.id)].slice(0, MAX_ITEMS);
      await saveUserList(STORAGE_KEYS.recentlyViewed, uid, updated);
      publish(uid, updated);
    } catch (error) {
      console.error('Error adding to recently viewed:', error);
    }
  };

  // Delete all recently viewed items from storage
  const clearRecentlyViewed = async () => {
    try {
      await saveUserList(STORAGE_KEYS.recentlyViewed, uid, []);
      publish(uid, []);
    } catch (error) {
      console.error('Error clearing recently viewed:', error);
    }
  };

  // Return list and helper functions
  return {
    recentlyViewed,
    addToRecentlyViewed,
    clearRecentlyViewed
  };
};
