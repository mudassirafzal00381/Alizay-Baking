// manages  user's favorite products in Alizay Baking app
// allows logged-in users to add or remove products from favorites
// saves the favorites in Firebase, updates the list automatically
// shares the favorites with all app screens.

// Imports
import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { addToFavorites, removeFromFavorites, subscribeToUserFavorites } from '../firebase/favoritesService';
import { openLogin } from '../navigation/navigationRef';
import Toast from 'react-native-toast-message';

// Create favorites context
const FavoritesContext = createContext();

// Provider managing user's saved favorite products
export const FavoritesProvider = ({ children }) => {
  // Logged-in user and favorites list state
  const { currentUser } = useAuth() || { currentUser: null };
  const [favorites, setFavorites] = useState([]);

  // Listen live to user's favorites (clear if logged out)
  useEffect(() => {
    if (!currentUser || currentUser.uid === 'guest') {
      setFavorites([]);
      return;
    }

    const unsubscribe = subscribeToUserFavorites(currentUser.uid, (favList) => {
      setFavorites(favList);
    });

    return () => unsubscribe();
  }, [currentUser]);

  // Check if a product is in favorites
  const isFavorited = (productId) => {
    return favorites.some(fav => fav.productId === productId);
  };

  // Add or remove a product from favorites (requires login)
  const toggleFavorite = async (productId) => {
    // Ask guest users to log in first
    if (!currentUser || currentUser.uid === 'guest') {
      Toast.show({
        type: 'info',
        text1: 'Login Required',
        text2: 'Please log in to add products to your favorites list.'
      });
      openLogin();
      return;
    }

    // Remove if already saved, otherwise add
    try {
      if (isFavorited(productId)) {
        await removeFromFavorites(currentUser.uid, productId);
        Toast.show({
          type: 'success',
          text1: 'Removed from Favorites'
        });
      } else {
        await addToFavorites(currentUser.uid, productId);
        Toast.show({
          type: 'success',
          text1: 'Added to Favorites'
        });
      }
    } catch (error) {
      console.error('Error toggling favorite:', error);
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: 'Failed to update favorites. Please try again.'
      });
    }
  };

  // Provide favorites list and helpers to all screens
  return (
    <FavoritesContext.Provider value={{ favorites, isFavorited, toggleFavorite }}>
      {children}
    </FavoritesContext.Provider>
  );
};

// Hook to read and toggle favorites in any screen
export const useFavorites = () => {
  return useContext(FavoritesContext);
};
