// Stage 4: looking around without a login, deleting the account, links, updates, problem reports
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { getStateFromPath } from '../../customer-app/node_modules/@react-navigation/core/lib/module/index.js';
import AppGate from '../../customer-app/src/components/AppGate';
import CartScreen from '../../customer-app/src/screens/cart/CartScreen';
import CheckoutScreen from '../../customer-app/src/screens/cart/CheckoutScreen';
import AccountScreen from '../../customer-app/src/screens/auth/account/AccountScreen';
import DeleteAccountScreen from '../../customer-app/src/screens/auth/account/DeleteAccountScreen';
import FavoritesScreen from '../../customer-app/src/screens/auth/account/FavoritesScreen';
import OrderHistoryScreen from '../../customer-app/src/screens/auth/account/OrderHistoryScreen';
import SavedAddressesScreen from '../../customer-app/src/screens/auth/account/SavedAddressesScreen';
import LoginScreen from '../../customer-app/src/screens/auth/LoginScreen';
import MessageScreen from '../../customer-app/src/screens/chat/MessageScreen';
import NotificationsScreen from '../../customer-app/src/screens/notifications/NotificationsScreen';
import OrderTrackingScreen from '../../customer-app/src/screens/orders/OrderTrackingScreen';
import HomeScreen from '../../customer-app/src/screens/home/HomeScreen';
import ProductDetailScreen from '../../customer-app/src/screens/products/ProductDetailScreen';
import { BackHandler, Platform } from 'react-native';
import { useStepBack } from '../../customer-app/src/hooks/useStepBack';
import { useCart } from '../../customer-app/src/context/CartContext';
import { linking } from '../../customer-app/src/navigation/linking';
import { idInPath, productPath } from '../../customer-app/src/utils/links';
import { keepProblem, sendProblems } from '../../customer-app/src/utils/problems';
import { askForRating } from '../../customer-app/src/utils/rating';
import { findAgain } from '../../customer-app/src/utils/reorder';
import { isOlder } from '../../customer-app/src/utils/version';
import { failNext, getData, listData, seed, signInAs, state } from '../fakes/store.js';
import { limits, storage } from '../stubs/async-storage.js';
import { control as store } from '../stubs/expo-store-review.js';
import { navigation, route } from '../stubs/navigation.js';
import { toasts } from '../stubs/toast.js';
import { CAKE, COOKIE, USER, cartItem, renderApp, saveCart, signedIn } from './helpers';

const settle = (ms = 0) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const press = async (text) => { await act(async () => { fireEvent.click(screen.getByText(text)); }); await settle(); };
const pageText = () => document.body.textContent;

describe('without a login', () => {
  it('shows the menu and prices', async () => {
    seed({ 'products/p1': COOKIE });
    renderApp(<HomeScreen />);
    await screen.findAllByText(/Choco Cookie/);
    expect(pageText()).toMatch(/200/);
  });

  it.each([
    ['checkout', CheckoutScreen], ['chat', MessageScreen], ['orders', OrderHistoryScreen], ['tracking', OrderTrackingScreen],
    ['favourites', FavoritesScreen], ['addresses', SavedAddressesScreen], ['notifications', NotificationsScreen], ['delete account', DeleteAccountScreen],
  ])('%s explains why it needs an account and opens the login', async (_name, Screen) => {
    renderApp(<Screen />);
    await settle();
    await press('Login');
    expect(navigation.navigate).toHaveBeenCalledWith('Login');
  });

  it('returns to the page that asked for the login', async () => {
    state().accounts.set(USER.email, { uid: 'u1', password: 'secret1', email: USER.email });
    seed({ 'users/u1': USER });
    renderApp(<LoginScreen navigation={navigation} />);
    await settle();
    const [email, password] = document.querySelectorAll('input');
    fireEvent.change(email, { target: { value: USER.email } });
    fireEvent.change(password, { target: { value: 'secret1' } });
    await press('Login');
    await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
  });

  it('offers a login instead of a logout in the account tab', async () => {
    renderApp(<AccountScreen navigation={navigation} />);
    await settle();
    expect(screen.queryByText('Logout')).toBeNull();
    expect(screen.queryByText('Delete My Account')).toBeNull();
    expect(screen.getByText('Create Account')).toBeTruthy();
  });

  it('moves the cart of a visitor into the account, and leaves nothing for the next person', async () => {
    seed({ 'users/u1': USER });
    saveCart([cartItem('p1', COOKIE, { quantity: 1, customization: {} })]);
    storage.set('@bakery_cart:guest', JSON.stringify([cartItem('p1', COOKIE, { quantity: 2, customization: {} }), cartItem('p2', CAKE)]));
    renderApp(<CartScreen navigation={navigation} />);
    await settle();
    await act(async () => { signInAs('u1'); });
    await settle(20);
    const saved = JSON.parse(storage.get('@bakery_cart:u1'));
    expect(saved.map((item) => [item.productId, item.quantity])).toEqual([['p1', 3], ['p2', 1]]);
    expect(JSON.parse(storage.get('@bakery_cart:guest') || '[]')).toEqual([]);
  });
});

describe('a phone with little storage', () => {
  afterEach(() => { limits.full = false; });
  const Lines = () => useCart().cartItems.map((item) => <p key={item.cartItemId}>{`${item.productId} x${item.quantity} ${item.image ? 'with photo' : 'no photo'}`}</p>);

  it('keeps both carts at login when nothing can be saved, and does not add them twice later', async () => {
    seed({ 'users/u1': USER });
    saveCart([cartItem('p1', COOKIE)]);
    storage.set('@bakery_cart:guest', JSON.stringify([cartItem('p2', CAKE)]));
    const first = renderApp(<Lines />);
    await settle();
    limits.full = true;
    await act(async () => { signInAs('u1'); });
    await settle(20);
    expect(pageText()).toMatch(/p1 x1/);
    expect(pageText()).toMatch(/p2 x1/);
    first.unmount();

    limits.full = false; // room again: the next start of the app
    for (let start = 0; start < 2; start += 1) {
      const again = renderApp(<Lines />);
      await settle(20);
      expect(pageText()).toMatch(/p1 x1 .*p2 x1 /);
      again.unmount();
    }
  });

  it('brings back a cart of many cakes with photos after the app was closed', async () => {
    const photo = `data:image/jpeg;base64,${'A'.repeat(390000)}`; // the admin panel allows 400,000
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    seed(Object.fromEntries(ids.map((id) => [`products/${id}`, { ...COOKIE, name: id, image: photo }])));
    signedIn();
    const Add = () => { const { addToCart } = useCart(); return <button onClick={() => ids.forEach((id) => addToCart({ id, ...COOKIE, image: photo }))}>fill</button>; };
    const first = renderApp(<Add />);
    await settle();
    await press('fill');
    first.unmount();

    renderApp(<Lines />);
    await settle(20);
    for (const id of ids) expect(pageText()).toContain(`${id} x1 with photo`);
  });
});

describe('the keyboard', () => {
  it('has room on every page and window with a text field', () => {
    const files = fs.readdirSync('customer-app/src', { recursive: true }).map((name) => `customer-app/src/${name}`.replace(/\\/g, '/')).filter((name) => name.endsWith('.js'));
    const covered = files.filter((name) => { const code = fs.readFileSync(name, 'utf8'); return /<TextInput/.test(code) && !/<KeyboardAvoidingView/.test(code); });
    // AddressExtras is a part of two pages that have one; the search field of Home is above the keyboard
    expect(covered.sort()).toEqual(['customer-app/src/components/AddressExtras.js', 'customer-app/src/screens/home/HomeScreen.js']);
  });
});

describe('deleting the account', () => {
  const open = async () => {
    const now = Math.floor(Date.now() / 1000);
    state().accounts.set(USER.email, { uid: 'u1', password: 'secret1', email: USER.email });
    seed({
      'users/u1': USER, 'users/u1/addresses/a1': { city: 'Lahore' }, 'users/u2': { name: 'Other' },
      'orders/o1': { userId: 'u1', userName: 'Test Customer', userPhone: '03001234567', status: 'delivered', totalAmount: 500, products: [] },
    });
    storage.set('@bakery_cart:u1', '[]').set('@bakery_cart:u2', '[]');
    state().currentUser = { uid: 'u1', email: USER.email, loginAt: now - 86400 };
    renderApp(<DeleteAccountScreen />);
    await screen.findByText('What stays');
    window.confirm = vi.fn(() => true);
  };
  const enter = (password) => fireEvent.change(document.querySelector('input'), { target: { value: password } });

  it('deletes nothing with a wrong password', async () => {
    await open();
    enter('wrong');
    await press('Delete My Account');
    expect(pageText()).toMatch(/This password is not right/);
    expect(getData('users/u1')).toMatchObject(USER);
  });

  it('deletes the account, signs out and forgets it on this phone only', async () => {
    await open();
    enter('secret1');
    await press('Delete My Account');
    await waitFor(() => expect(toasts.at(-1)?.text1).toBe('Account deleted'));
    expect(getData('users/u1')).toBeUndefined();
    expect(getData('users/u1/addresses/a1')).toBeUndefined();
    expect(getData('users/u2')).toBeTruthy();
    expect(JSON.stringify(getData('orders/o1'))).not.toMatch(/Test Customer|0300/);
    expect(getData('orders/o1').totalAmount).toBe(500);
    expect(state().currentUser).toBeNull();
    expect([...storage.keys()].filter((key) => /:u\d$/.test(key))).toEqual(['@bakery_cart:u2']);
  });

  it('says it is done when only the answer got lost, and keeps the account when nothing arrived', async () => {
    await open();
    enter('secret1');
    failNext('request', 'deleteAccount');
    await press('Delete My Account');
    expect(pageText()).toMatch(/No answer from the bakery/);
    expect(state().currentUser).toBeTruthy();
    failNext('answer', 'deleteAccount');
    await press('Delete My Account');
    await waitFor(() => expect(state().currentUser).toBeNull());
    expect(toasts.at(-1).text1).toBe('Account deleted');
  });
});

describe('update and maintenance', () => {
  const app = async (settings) => { if (settings) seed({ 'settings/app': settings }); render(<AppGate>the menu</AppGate>); await settle(); return pageText(); };

  it('compares versions as numbers and never locks out on nonsense', () => {
    expect(isOlder('1.9.0', '1.10.0')).toBe(true);
    expect(isOlder('1.10.0', '1.9.9')).toBe(false);
    expect(isOlder('1.0.0', '1.0.0')).toBe(false);
    for (const wrong of ['', undefined, 'abc', '2.x', {}]) expect(isOlder('1.0.0', wrong)).toBe(false);
  });
  it('stays open without settings', async () => { expect(await app()).toBe('the menu'); });
  it('stays open when the settings cannot be loaded', async () => { failNext('listen', 'settings'); failNext('get', 'settings'); expect(await app()).toBe('the menu'); });
  it('shows the message of the bakery', async () => { expect(await app({ maintenance: true, maintenanceMessage: 'Back at 5 PM' })).toMatch(/Back at 5 PM/); });
  it('asks for an update only when there is a link to the store', async () => {
    expect(await app({ minVersionAndroid: '9.0.0', minVersionIos: '9.0.0' })).toBe('the menu');
    await act(async () => seed({ 'settings/app': { minVersionAndroid: '9.0.0', minVersionIos: '9.0.0', androidLink: 'https://play.example', iosLink: 'https://apple.example' } }));
    document.body.innerHTML = '';
    expect(await app()).toMatch(/Please update the app/);
  });
});

describe('problem reports', () => {
  it('sends the kind of error and the place, nothing personal, and waits for the internet', async () => {
    const error = new Error('Cannot send to sara@example.test at 0300 1234567');
    error.stack = 'Error: x\n    at saveOrder (index.bundle:1:22)\n    at async pay (index.bundle:1:30)';
    await keepProblem(error, { fatal: true });
    await keepProblem(error);
    failNext('request', 'reportProblem');
    await sendProblems();
    expect(listData('appProblems')).toHaveLength(0);
    await sendProblems();
    const [saved, ...others] = listData('appProblems');
    expect(others).toHaveLength(0);
    expect(saved).toMatchObject({ count: 1, fatal: true, version: '1.0.0' });
    expect(saved.place).toMatch(/^saveOrder/);
    expect(JSON.stringify(saved)).not.toMatch(/sara|0300/);
    await sendProblems();
    expect(getData('appProblems/' + [...state().docs.keys()].find((key) => key.startsWith('appProblems/')).split('/')[1]).count).toBe(1);
  });
});

describe('order again', () => {
  const Cart = ({ run }) => { run(useCart()); return null; };

  it("uses today's menu and leaves out what is gone, sold out or custom", async () => {
    seed({ 'products/p1': { ...COOKIE, price: 250 }, 'products/p2': { ...CAKE, stock: 0 } });
    const { lines, missing } = await findAgain({ products: [
      { productId: 'p1', productName: 'Choco Cookie', productPrice: 100, quantity: 3 }, { productId: 'p2', productName: 'Truffle Cake', quantity: 1 },
      { productId: 'gone', productName: 'Old Cake', quantity: 1 }, { productId: 'custom_cake', productName: 'My Cake', quantity: 1 },
    ] });
    expect(lines.map(({ product, quantity }) => [product.id, product.price, quantity])).toEqual([['p1', 250, 3]]);
    expect(missing).toEqual(['Truffle Cake', 'Old Cake', 'My Cake']);
  });

  it('puts a delivered order back into the cart', async () => {
    let cart;
    route.params = { orderId: 'o1' };
    signedIn();
    seed({ 'products/p1': COOKIE, 'orders/o1': { userId: 'u1', status: 'delivered', totalAmount: 400, products: [{ productId: 'p1', productName: 'Choco Cookie', quantity: 2, customization: {} }] } });
    renderApp(<><OrderTrackingScreen navigation={navigation} /><Cart run={(value) => { cart = value; }} /></>);
    await screen.findByText(/Order Again/);
    await press(/Order Again/);
    await waitFor(() => expect(cart.cartItems.map((item) => [item.productId, item.quantity])).toEqual([['p1', 2]]));
    expect(navigation.navigate).toHaveBeenCalledWith('MainTabs', { screen: 'CartTab' });
  });
});

describe('the back button of the phone', () => {
  const real = Platform.OS;
  afterEach(() => { Platform.OS = real; vi.restoreAllMocks(); });

  it('goes one step back, leaves on the first step, and waits while an order is sent', () => {
    let press;
    vi.spyOn(BackHandler, 'addEventListener').mockImplementation((_name, listener) => { press = listener; return { remove() {} }; });
    Platform.OS = 'android';
    const setStep = vi.fn();
    const Form = ({ step, locked }) => { useStepBack(step, setStep, locked); return null; };
    const { rerender } = render(<Form step={3} />);
    expect(press()).toBe(true);
    expect(setStep).toHaveBeenCalledWith(2);
    rerender(<Form step={3} locked />);
    expect(press()).toBe(true);
    expect(setStep).toHaveBeenCalledTimes(1);
    rerender(<Form step={1} />);
    expect(press()).toBe(false);
  });
});

describe('rating', () => {
  afterEach(() => vi.useRealTimers());
  it('opens the window of the phone at most once in four months, and only in an app from a store', async () => {
    Object.assign(store, { asked: 0, available: false });
    expect(await askForRating()).toBe(false);
    store.available = true;
    expect(await askForRating()).toBe(true);
    expect(await askForRating()).toBe(false);
    vi.useFakeTimers({ now: Date.now() + 121 * 86400000, toFake: ['Date'] });
    expect(await askForRating()).toBe(true);
    expect(store.asked).toBe(2);
  });
});

describe('links', () => {
  const deepest = (path) => { let at = getStateFromPath(path, linking.config).routes.at(-1); while (at.state) at = at.state.routes.at(-1); return [at.name, at.params]; };

  it('open the right page, with the menu behind it', () => {
    expect(getStateFromPath('/product/x--p1', linking.config).routes[0].name).toBe('MainTabs');
    expect(deepest(productPath({ id: 'p 1/ü', name: 'Red Velvet' }))).toEqual(['ProductDetail', { productId: 'p 1/ü' }]);
    expect(deepest('/account/orders/request/r1')).toEqual(['OrderTrackingScreen', { kind: 'request', orderId: 'r1' }]);
    expect(deepest('/menu')[0]).toBe('ProductList');
    expect(idInPath('%E0%A4%A')).toBe('');
  });

  it('find a product from the short address of the website, also after a new name', async () => {
    expect(deepest('/product/red-velvet')).toEqual(['ProductDetail', { productId: 'name:red-velvet' }]);
    for (const name of ['choco-cookie', 'old-cookie']) {
      route.params = { productId: `name:${name}` };
      seed({ 'products/p1': { ...COOKIE, earlierNames: ['Old Cookie'] } });
      const view = renderApp(<ProductDetailScreen />);
      await screen.findAllByText('Choco Cookie');
      view.unmount();
    }
    route.params = { productId: 'name:nothing-like-it' };
    renderApp(<ProductDetailScreen />);
    await settle();
    expect(pageText()).toMatch(/no longer|not found|not available/i);
  });

  it('load the product that was shared, and say so when it is gone', async () => {
    route.params = { productId: 'p1' };
    seed({ 'products/p1': COOKIE });
    const view = renderApp(<ProductDetailScreen />);
    await screen.findAllByText('Choco Cookie');
    view.unmount();
    route.params = { productId: 'gone' };
    renderApp(<ProductDetailScreen />);
    await settle();
    expect(pageText()).toMatch(/no longer|not found|not available/i);
  });
});

describe('what the stores see', () => {
  const read = (file) => JSON.parse(fs.readFileSync(`customer-app/${file}`, 'utf8'));
  const { expo } = read('app.json');

  it('asks for no permission that the app does not use', () => {
    expect(JSON.stringify(expo.plugins)).not.toMatch(/expo-camera/);
    expect(expo.android.permissions).toBeUndefined();
    expect(expo.android.blockedPermissions.join()).toMatch(/RECORD_AUDIO.*SYSTEM_ALERT_WINDOW/);
    const picker = expo.plugins.find((plugin) => plugin[0] === 'expo-image-picker')[1];
    expect(picker.microphonePermission).toBe(false);
    expect(picker.cameraPermission).toMatch(/bakery/);
  });

  it('has only pictures that exist, and every plugin is installed', () => {
    for (const file of [expo.icon, expo.splash.image, expo.android.adaptiveIcon.foregroundImage, './assets/notification-icon.png']) expect(fs.existsSync(`customer-app/${file}`)).toBe(true);
    const { dependencies } = read('package.json');
    for (const plugin of expo.plugins.map((item) => [item].flat()[0]).filter((name) => !name.startsWith('.'))) expect(dependencies[plugin]).toBeTruthy();
  });

  it('opens website links only when the address of the website is known', () => {
    const withSiteLinks = createRequire(import.meta.url)('../../customer-app/plugins/withSiteLinks.js');
    try {
      expect(withSiteLinks({ name: 'x' })).toEqual({ name: 'x' });
      vi.stubEnv('EXPO_PUBLIC_SITE_URL', 'https://bakery.example');
      const { android, ios } = withSiteLinks({ android: { package: 'a' } });
      expect(ios.associatedDomains).toEqual(['applinks:bakery.example']);
      expect(android.package).toBe('a');
      expect(android.intentFilters[0]).toMatchObject({ autoVerify: true });
      expect(android.intentFilters[0].data.map(({ pathPrefix }) => pathPrefix)).not.toContain('/');
    } finally { vi.unstubAllEnvs(); }
  });
});
