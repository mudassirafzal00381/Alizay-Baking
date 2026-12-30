import { render } from '@testing-library/react';
import { vi } from 'vitest';
import { AuthProvider, useAuth } from '../../customer-app/src/context/AuthContext';
import { CartProvider } from '../../customer-app/src/context/CartContext';
import { FavoritesProvider } from '../../customer-app/src/context/FavoritesContext';
import { seed, signInAs } from '../fakes/store.js';
import { storage } from '../stubs/async-storage.js';

// The bakery needs 24 hours: in the evening "tomorrow, 5:30 PM" would be too soon. Always 10 in the morning.
export const morning = () => { vi.useRealTimers(); vi.useFakeTimers({ now: new Date().setHours(10, 0, 0, 0), toFake: ['Date'] }); };

export const USER = { name: 'Test Customer', phone: '03001234567', email: 'u1@example.test' };
export const CAKE = { name: 'Truffle Cake', category: 'Birthday Cakes', price: 1000, discount: 0, stock: 99, image: '' };
export const COOKIE = { name: 'Choco Cookie', category: 'Cookies', price: 200, discount: 0, stock: 99, image: '' };

export const signedIn = (uid = 'u1', data = {}) => {
  seed({ [`users/${uid}`]: { ...USER, ...data } });
  signInAs(uid);
};

// Like App.js: screens appear only after the sign-in state is known
const WhenReady = ({ children }) => (useAuth().loading ? null : children);

export const renderApp = (ui) => render(
  <AuthProvider><CartProvider><FavoritesProvider><WhenReady>{ui}</WhenReady></FavoritesProvider></CartProvider></AuthProvider>,
);

export const cartItem = (productId, product, extra = {}) => ({
  cartItemId: `c_${productId}`, productId, productName: product.name, productPrice: product.price,
  discount: product.discount || 0, quantity: 1, sizeMultiplier: 1, isCake: /cake/i.test(product.category),
  customization: { size: '1lb' }, ...extra,
});
export const saveCart = (items, uid = 'u1') => storage.set(`@bakery_cart:${uid}`, JSON.stringify(items));
