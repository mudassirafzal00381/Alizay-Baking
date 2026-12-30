import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import CheckoutScreen from '../../customer-app/src/screens/cart/CheckoutScreen';
import CartScreen from '../../customer-app/src/screens/cart/CartScreen';
import OrderConfirmationScreen from '../../customer-app/src/screens/orders/OrderConfirmationScreen';
import { useCart } from '../../customer-app/src/context/CartContext';
import { placeOrder } from '../../customer-app/src/firebase/orderService';
import { toLocalDateString } from '../../customer-app/src/utils/date';
import { setApp } from '../fakes/functions.js';
import { failNext, getData, listData, seed, state } from '../fakes/store.js';
import { toasts } from '../stubs/toast.js';
import { storage } from '../stubs/async-storage.js';
import { navigation, route } from '../stubs/navigation.js';
import { CAKE, COOKIE, cartItem, morning, renderApp, saveCart, signedIn } from './helpers';

beforeEach(morning);
afterAll(() => vi.useRealTimers());
const CartProbe = ({ run }) => { run(useCart()); return null; };
const lastToast = () => toasts.at(-1);
const fill = (placeholder, value) => fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
const press = async (text) => { await act(async () => { fireEvent.click(screen.getByText(text)); }); };

const openCheckout = async (items = [cartItem('p1', COOKIE, { quantity: 2 })]) => {
  signedIn();
  seed({ 'products/p1': COOKIE, 'products/p2': CAKE });
  saveCart(items);
  renderApp(<CheckoutScreen />);
  await screen.findByText('Continue');
};

const fillAddress = (phone = '0300-1234567') => {
  const inputs = [...document.querySelectorAll('input, textarea')];
  const byPlaceholder = (re) => inputs.find((i) => re.test(i.placeholder));
  fireEvent.change(byPlaceholder(/name|doe/i), { target: { value: 'Test Customer' } });
  fireEvent.change(byPlaceholder(/03/), { target: { value: phone } });
  fireEvent.change(byPlaceholder(/street|house|address/i), { target: { value: 'House 1, Street 2' } });
  fireEvent.change(byPlaceholder(/muzaffargarh/i) || inputs.at(-1), { target: { value: 'Lahore' } });
};

const goToPayment = async (day = /Tomorrow/, time = '05:30 PM') => {
  fillAddress();
  await press('Continue');
  await press(day);
  fill('e.g. 05:30 PM', time);
  await press('Continue');
  await press('Cash on Delivery');
};

describe('checkout', () => {
  it('sends an empty cart back instead of showing the form', async () => {
    signedIn();
    renderApp(<CheckoutScreen />);
    await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
    expect(lastToast().text1).toBe('Your cart is empty');
  });

  it.each(['abcdefghijk', '12345', '04212345678'])('refuses the phone number %s and marks the field', async (phone) => {
    await openCheckout();
    fillAddress(phone);
    await press('Continue');
    expect(lastToast().text1).toBe('Invalid Phone Number');
    expect(screen.queryByText('When should we deliver?')).toBeNull();
  });

  it('asks for a time', async () => {
    await openCheckout();
    fillAddress();
    await press('Continue');
    await press(/Tomorrow/);
    await press('Continue');
    expect(lastToast().text1).toBe('Time Required');
  });

  it('places one order with a clean phone number and the right total', async () => {
    await openCheckout();
    await goToPayment();
    await press(/Place Order/);
    await waitFor(() => expect(listData('orders')).toHaveLength(1));
    expect(listData('orders')[0]).toMatchObject({ userPhone: '03001234567', totalAmount: 700, deliveryFee: 300, status: 'placed' });
    expect(getData('users/u1').orderCount).toBe(1);
  });

  it('shows the advance before ordering, the same as the server saves', async () => {
    seed({ 'settings/global': { advancePercent: 50, advanceFrom: 500, paymentAccounts: 'Example Bank' } });
    await openCheckout();
    await goToPayment();
    expect(screen.getAllByText(/we ask for PKR 350 in advance/).length).toBeGreaterThan(0);
    await press(/Place Order/);
    await waitFor(() => expect(listData('orders')).toHaveLength(1));
    expect(listData('orders')[0].advanceRequired).toBe(350);
  });

  it('creates a single order when Place Order is tapped twice quickly', async () => {
    await openCheckout();
    await goToPayment();
    const button = screen.getByText(/Place Order/);
    await act(async () => { fireEvent.click(button); fireEvent.click(button); fireEvent.click(button); });
    await waitFor(() => expect(listData('orders').length).toBeGreaterThan(0));
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(listData('orders')).toHaveLength(1);
  });

  it('stops when a product sold out during checkout', async () => {
    await openCheckout();
    await goToPayment();
    seed({ 'products/p1': { ...COOKIE, stock: 0 } });
    await press(/Place Order/);
    await waitFor(() => expect(lastToast().text2).toMatch(/Out of stock: Choco Cookie/));
    expect(listData('orders')).toHaveLength(0);
  });

  it('stops when a product was deleted during checkout', async () => {
    await openCheckout();
    await goToPayment();
    state().docs.delete('products/p1');
    await press(/Place Order/);
    await waitFor(() => expect(lastToast().text2).toMatch(/Out of stock/));
    expect(listData('orders')).toHaveLength(0);
  });

  it('shows the new total when a price changed, then accepts the order', async () => {
    await openCheckout();
    await goToPayment();
    seed({ 'products/p1': { ...COOKIE, price: 300 } });
    await press(/Place Order/);
    await waitFor(() => expect(lastToast().text2).toMatch(/prices have changed/));
    expect(listData('orders')).toHaveLength(0);
    await press(/Place Order/);
    await waitFor(() => expect(listData('orders')).toHaveLength(1));
    expect(listData('orders')[0].totalAmount).toBe(900);
  });

  it('lets the customer try again after a failed order', async () => {
    await openCheckout();
    await goToPayment();
    failNext('add', 'orders');
    await press(/Place Order/);
    await waitFor(() => expect(lastToast().text2).toMatch(/No answer from the bakery/));
    expect(listData('orders')).toHaveLength(0);
    await press(/Place Order/);
    await waitFor(() => expect(listData('orders')).toHaveLength(1));
  });

  it('makes one order when the answer got lost and the customer presses again', async () => {
    await openCheckout();
    await goToPayment();
    failNext('answer', 'placeOrder');
    await press(/Place Order/);
    await waitFor(() => expect(lastToast().text2).toMatch(/No answer from the bakery/));
    expect(listData('orders')).toHaveLength(1);
    await press(/Place Order/);
    await waitFor(() => expect(navigation.reset).toHaveBeenCalled());
    expect(listData('orders')).toHaveLength(1);
    expect(getData('users/u1').orderCount).toBe(1);
  });

  it('shows the number of the order and saves where it came from', async () => {
    await openCheckout();
    setApp('1:1:android:demo');
    await goToPayment();
    await press(/Place Order/);
    await waitFor(() => expect(navigation.reset).toHaveBeenCalled());
    const { orderId, orderData } = navigation.reset.mock.calls[0][0].routes[0].params;
    expect(orderData).toMatchObject({ orderNumber: 'AB-1001', status: 'placed', totalAmount: 700 });
    expect(getData(`orders/${orderId}`)).toMatchObject({ source: 'android', appVersion: '1.0.0' });
    expect(listData('notifications')[0].body).toContain('#AB-1001');
  });

  it('tells the customer what the server says', async () => {
    await openCheckout([cartItem('p1', COOKIE, { quantity: 101 })]);
    await goToPayment();
    await press(/Place Order/);
    await waitFor(() => expect(lastToast().text2).toMatch(/quantity must be between 1 and 100/));
    expect(listData('orders')).toHaveLength(0);
  });

  it('saves a new address in the account, once', async () => {
    await openCheckout();
    fillAddress();
    await press('Continue');
    await waitFor(() => expect(listData('users/u1/addresses')).toHaveLength(1));
    expect(listData('users/u1/addresses')[0]).toMatchObject({ phone: '03001234567', city: 'Lahore' });
  });

  it('sends same-day orders for approval, using the local day', async () => {
    seed({ 'settings/global': { defaultLeadHours: 0 } });
    await openCheckout();
    await goToPayment(/Today/, '11:59 PM');
    await press(/Place Order/);
    await waitFor(() => expect(listData('orders')).toHaveLength(1));
    expect(listData('orders')[0]).toMatchObject({ status: 'waiting_for_approval', deliveryDate: toLocalDateString(new Date()) });
  });
});

describe('placeOrder', () => {
  const details = {
    userId: 'u1', userName: 'Sara', userPhone: '03001234567', fulfillmentType: 'pickup', deliveryDate: toLocalDateString(new Date(Date.now() + 86400000)),
    deliveryTime: '5 PM', paymentMethod: 'cod', specialInstructions: '',
  };
  it('sends only the choice of the customer, never prices or names', async () => {
    signedIn();
    seed({ 'products/p2': CAKE });
    const item = cartItem('p2', { ...CAKE, name: 'Fake', price: 1 }, { sizeMultiplier: 0.1, customization: { size: '2lb', designImageUrl: null } });
    await expect(placeOrder({ ...details, products: [item], totalAmount: 1 })).rejects.toThrow('prices have changed');
    await placeOrder({ ...details, products: [item], totalAmount: 2000 });
    expect(listData('orders')[0]).toMatchObject({ totalAmount: 2000, userId: 'u1' });
    expect(listData('orders')[0].products[0]).toMatchObject({ productName: 'Truffle Cake', productPrice: 1000, sizeMultiplier: 2 });
  });
  it('makes a second order when the customer really orders the same again', async () => {
    signedIn();
    seed({ 'products/p1': COOKIE });
    const again = { ...details, products: [cartItem('p1', COOKIE)], totalAmount: 200 };
    const first = await placeOrder(again);
    const second = await placeOrder(again);
    expect(second.orderNumber).not.toBe(first.orderNumber);
    expect(listData('orders')).toHaveLength(2);
  });
});

describe('cart', () => {

  it('shows the price of a discounted cake by weight', async () => {
    signedIn();
    saveCart([cartItem('p2', CAKE, { sizeMultiplier: 2, discount: 10, customization: { size: '2lb' } })]);
    renderApp(<CartScreen />);
    expect((await screen.findAllByText('PKR 1,800')).length).toBeGreaterThan(0);
  });
  it('keeps items apart when the customer choices differ and adds up identical ones', async () => {
    signedIn();
    let cart;
    renderApp(<CartProbe run={(c) => { cart = c; }} />);
    await waitFor(() => expect(cart.isLoading).toBe(false));
    const add = (custom) => act(async () => cart.addToCart({ id: 'p2', ...CAKE }, custom, 1));
    await add({ size: '1lb', specialInstructions: 'No nuts' });
    await add({ size: '1lb', specialInstructions: 'Extra nuts' });
    await add({ size: '1lb', specialInstructions: 'No nuts' });
    expect(cart.cartItems.map((i) => [i.customization.specialInstructions, i.quantity])).toEqual([['No nuts', 2], ['Extra nuts', 1]]);
  });
  it('does not show one customer the cart of another', async () => {
    signedIn('u1');
    saveCart([cartItem('p1', COOKIE)], 'u1');
    let cart;
    renderApp(<CartProbe run={(c) => { cart = c; }} />);
    await waitFor(() => expect(cart.cartItems).toHaveLength(1));
    await act(async () => signedIn('u2'));
    await waitFor(() => expect(cart.isLoading).toBe(false));
    expect(cart.cartItems).toHaveLength(0);
    expect(JSON.parse(storage.get('@bakery_cart:u1'))).toHaveLength(1);
  });
  it('keeps the cart saved by the previous app version', async () => {
    signedIn();
    storage.set('@bakery_cart', JSON.stringify([cartItem('p1', COOKIE)]));
    let cart;
    renderApp(<CartProbe run={(c) => { cart = c; }} />);
    await waitFor(() => expect(cart.cartItems).toHaveLength(1));
  });
  it('opens with an empty cart when the saved cart is damaged', async () => {
    signedIn();
    storage.set('@bakery_cart:u1', '{broken');
    let cart;
    renderApp(<CartProbe run={(c) => { cart = c; }} />);
    await waitFor(() => expect(cart.isLoading).toBe(false));
    expect(cart.cartItems).toEqual([]);
  });
});

describe('order confirmation', () => {
  const show = async (status) => {
    signedIn();
    route.params = { orderId: 'order123456', orderData: { status, products: [], totalAmount: 100 } };
    renderApp(<OrderConfirmationScreen />);
    await act(async () => {});
  };
  it('does not call an order confirmed while it waits for approval', async () => {
    await show('waiting_for_approval');
    expect(screen.queryByText(/Order Confirmed/)).toBeNull();
    expect(screen.getByText(/need our approval/)).toBeInTheDocument();
  });
  it('sends Back to Home, and lets other actions through', async () => {
    await show('placed');
    const back = { data: { action: { type: 'GO_BACK' } }, preventDefault: vi.fn() };
    navigation.listeners.beforeRemove(back);
    expect(back.preventDefault).toHaveBeenCalled();
    expect(navigation.reset).toHaveBeenCalled();
    const reset = { data: { action: { type: 'RESET' } }, preventDefault: vi.fn() };
    navigation.listeners.beforeRemove(reset);
    expect(reset.preventDefault).not.toHaveBeenCalled();
  });
});
