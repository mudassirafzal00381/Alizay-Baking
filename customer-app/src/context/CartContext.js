// manages  shopping cart of the Alizay Baking app.
//  allows users to add products, remove items,
//  change quantities, customize cakes, 
// save cart items in phone storage
// calculate the subtotal, delivery fee , final bill
//  shares cart information with all app screens.

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import Toast from 'react-native-toast-message';
import { useAuth } from './AuthContext';
import { isCake, getMultiplier, calculateCartTotals } from '../utils/pricing';
import { STORAGE_KEYS, loadUserList, saveUserList } from '../utils/userStorage';

// Cart context
const CartContext = createContext();

// Two cart lines are the same only if every customer choice matches
const sameCustomization = (a = {}, b = {}) =>
  ['size', 'flavor', 'message', 'themeColor', 'specialInstructions', 'designImageUrl']
    .every(key => (a[key] || '') === (b[key] || ''));

// Put a line into a list, or raise the quantity of an identical line
const mergeLine = (list, line) => {
  const isSame = item => item.productId === line.productId && sameCustomization(item.customization, line.customization);
  return list.some(isSame)
    ? list.map(item => (isSame(item) ? { ...item, quantity: item.quantity + line.quantity } : item))
    : [...list, line];
};

// What a visitor puts into the cart before signing in moves into the cart of the account
const loadCart = async (uid) => {
  const saved = await loadUserList(STORAGE_KEYS.cart, uid);
  if (!uid) return saved;
  const asVisitor = await loadUserList(STORAGE_KEYS.cart, null);
  if (asVisitor.length === 0) return saved;
  const together = asVisitor.reduce(mergeLine, saved);
  await saveUserList(STORAGE_KEYS.cart, uid, together);
  await saveUserList(STORAGE_KEYS.cart, null, []);
  if (saved.length > 0) Toast.show({ type: 'info', text1: 'Your carts were put together', text2: 'Items from your last visit are in the cart too.' });
  return together;
};

// Provider managing cart items, edits, and totals
export const CartProvider = ({ children }) => {
  // Cart items list and initial loading flag
  const [cartItems, setCartItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // The cart belongs to the signed-in customer
  const { currentUser } = useAuth();
  const uid = currentUser?.uid || null;
  const loadedFor = useRef(undefined);

  // Load this customer's saved cart when the app starts or the account changes
  useEffect(() => {
    let active = true;
    loadedFor.current = undefined;
    setIsLoading(true);
    setCartItems([]);
    loadCart(uid)
      .then(stored => {
        // Keep anything added while the saved cart was still loading
        if (active) setCartItems(prev => [...stored, ...prev]);
      })
      .catch(error => console.error('Error loading cart:', error))
      .finally(() => {
        if (!active) return;
        loadedFor.current = uid;
        setIsLoading(false);
      });
    return () => { active = false; };
  }, [uid]);

  // Save every cart change to phone storage
  useEffect(() => {
    if (isLoading || loadedFor.current !== uid) return;
    saveUserList(STORAGE_KEYS.cart, uid, cartItems)
      .catch(error => console.error('Error saving cart:', error));
  }, [cartItems, isLoading, uid]);

  // Add product to cart, or increase the quantity of an identical item
  const addToCart = (product, customization = {}, quantity = 1, { silent = false } = {}) => {
    const isItemCake = isCake(product.category);
    const selectedSize = isItemCake ? (customization.size || '1lb') : '1pc';
    const sizeMultiplier = isItemCake ? getMultiplier(selectedSize) : 1;

    // Build complete customization fields
    const fullCustomization = {
      size: selectedSize,
      flavor: customization.flavor || 'Standard',
      message: isItemCake ? (customization.message || '') : '',
      themeColor: customization.themeColor || '',
      specialInstructions: isItemCake ? (customization.specialInstructions || '') : '',
      designImageUrl: isItemCake ? (customization.designImageUrl || customization.designImage || null) : null
    };

    setCartItems(prev => mergeLine(prev, {
      cartItemId: `cart_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`,
      productId: product.id,
      productName: product.name || product.productName || 'Item',
      productPrice: product.price || 0,
      originalPrice: product.originalPrice || product.price || 0,
      discount: product.discount || 0,
      image: product.image || product.images?.[0] || null,
      quantity,
      customization: fullCustomization,
      isCake: isItemCake,
      weight: isItemCake ? selectedSize : null,
      sizeMultiplier,
      unitPrice: product.price || 0
    }));
    if (!silent) Toast.show({ type: 'success', text1: 'Added to Cart', text2: `${product.name || 'Item'} is in your cart 🛒` });
  };

  // Remove one item from cart and show notice
  const removeFromCart = (cartItemId) => {
    setCartItems(prev => prev.filter(item => item.cartItemId !== cartItemId));
    Toast.show({
      type: 'info',
      text1: 'Removed from Cart',
      text2: 'The item has been cleared from your cart.',
      position: 'top',
      topOffset: 60
    });
  };

  // Change item quantity (removes item if 0 or less)
  const updateQuantity = (cartItemId, newQuantity) => {
    if (newQuantity <= 0) {
      removeFromCart(cartItemId);
      return;
    }
    setCartItems(prev => prev.map(item =>
      item.cartItemId === cartItemId ? { ...item, quantity: newQuantity } : item
    ));
  };

  // Update saved cake options or quantity for a cart item
  const updateCartItem = (cartItemId, customization, quantity) => {
    setCartItems(prev => prev.map(item => {
        if (item.cartItemId === cartItemId) {
          const isItemCake = item.isCake;
          const selectedSize = isItemCake ? (customization.size || '1lb') : '1pc';
          const sizeMultiplier = isItemCake ? getMultiplier(selectedSize) : 1;

          return {
            ...item,
            quantity: isItemCake ? item.quantity : quantity,
            customization: {
              ...item.customization,
              size: selectedSize,
              message: isItemCake ? (customization.message || '') : '',
              specialInstructions: isItemCake ? (customization.specialInstructions || '') : '',
              designImageUrl: isItemCake ? (customization.designImageUrl || null) : null
            },
            weight: isItemCake ? selectedSize : null,
            sizeMultiplier: sizeMultiplier
          };
        }
        return item;
      }));
    Toast.show({ type: 'success', text1: 'Cart Updated', text2: 'Cart item details updated! 🛒' });
  };

  // Replace saved prices with the current menu prices (used at checkout)
  const updatePrices = (priceByProductId) => {
    setCartItems(prev => prev.map(item => {
      const current = priceByProductId[item.productId];
      return current
        ? { ...item, productPrice: current.price, unitPrice: current.price, originalPrice: current.price, discount: current.discount }
        : item;
    }));
  };

  // Empty the cart
  const clearCart = () => setCartItems([]);

  // Calculate subtotal, delivery fee (free over PKR 3,000), and final total
  const getCartTotal = () => calculateCartTotals(cartItems);

  // Shared cart data, functions, and total item count
  const value = {
    cartItems,
    isLoading,
    addToCart,
    removeFromCart,
    updateQuantity,
    updateCartItem,
    updatePrices,
    clearCart,
    getCartTotal,
    cartCount: cartItems.reduce((sum, item) => sum + item.quantity, 0)
  };

  // Provide cart state to all screens
  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
};

// Hook to use cart data and actions in any screen
export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};

// Export cart context
export default CartContext;
