import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ProductCard from '../../customer-app/src/components/ProductCard';
import AddReviewModal from '../../customer-app/src/components/AddReviewModal';
import NetworkBanner from '../../customer-app/src/components/NetworkBanner';
import ReviewCard from '../../customer-app/src/components/ReviewCard';
import HomeScreen from '../../customer-app/src/screens/home/HomeScreen';
import ProductDetailScreen from '../../customer-app/src/screens/products/ProductDetailScreen';
import ProductListScreen from '../../customer-app/src/screens/products/ProductListScreen';
import CustomCakeBuilderScreen from '../../customer-app/src/screens/products/CustomCakeBuilderScreen';
import OrderTrackingScreen from '../../customer-app/src/screens/orders/OrderTrackingScreen';
import OrderHistoryScreen from '../../customer-app/src/screens/auth/account/OrderHistoryScreen';
import AccountScreen from '../../customer-app/src/screens/auth/account/AccountScreen';
import SavedAddressesScreen from '../../customer-app/src/screens/auth/account/SavedAddressesScreen';
import RecentlyViewedScreen from '../../customer-app/src/screens/auth/account/RecentlyViewedScreen';
import SignUpScreen from '../../customer-app/src/screens/auth/SignUpScreen';
import NotificationsScreen from '../../customer-app/src/screens/notifications/NotificationsScreen';
import MessageScreen from '../../customer-app/src/screens/chat/MessageScreen';
import { addReview } from '../../customer-app/src/firebase/productService';
import { useAuth } from '../../customer-app/src/context/AuthContext';
import { callsTo, failNext, getData, listData, listenerCount, seed, signInAs, state } from '../fakes/store.js';
import { toasts } from '../stubs/toast.js';
import { storage } from '../stubs/async-storage.js';
import { navigation, route } from '../stubs/navigation.js';
import { emit as emitNetwork } from '../stubs/netinfo.js';
import { control as picker } from '../stubs/expo-image-picker.js';
import { control as resizer } from '../stubs/expo-image-manipulator.js';
import { toLocalDateString } from '../../customer-app/src/utils/date';
import { CAKE, COOKIE, USER, renderApp, signedIn } from './helpers';

const settle = (ms = 0) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const press = async (target) => { await act(async () => { fireEvent.click(typeof target === 'string' || target instanceof RegExp ? screen.getByText(target) : target); }); };
const type = (el, value) => fireEvent.change(el, { target: { value } });
const pageText = () => document.body.textContent;
const expectCleanText = () => expect(pageText()).not.toMatch(/undefined|NaN|\[object/);
const open = async (Screen, params = {}, data = {}) => {
  route.params = params;
  signedIn();
  seed(data);
  const view = renderApp(<Screen navigation={navigation} />);
  await settle();
  return view;
};

describe('product card', () => {
  it('shows a product with missing details without "undefined"', async () => {
    renderApp(<ProductCard product={{ id: 'x' }} />);
    await settle();
    expectCleanText();
  });
  it('blocks Add when out of stock', async () => {
    const onAdd = vi.fn();
    renderApp(<ProductCard product={{ id: 'x', ...COOKIE, stock: 0 }} onAddToCart={onAdd} />);
    await settle();
    await press('Out of Stock');
    expect(onAdd).not.toHaveBeenCalled();
  });
  it('allows seeded products that only have isAvailable', async () => {
    const { stock: _stock, ...seeded } = COOKIE;
    renderApp(<ProductCard product={{ id: 'x', ...seeded, isAvailable: true }} />);
    await settle();
    expect(screen.getByText('Add')).toBeInTheDocument();
  });
});

describe('home', () => {
  it('opens and searches with incomplete products, categories and price tiers', async () => {
    await open(HomeScreen, {}, {
      'products/a': { price: 5 }, 'products/b': { ...COOKIE, isFeatured: true, featured: true }, 'categories/c': {},
      'settings/global': { customPricingTiers: [{ name: 'Basic' }, { price: 3 }, null] },
    });
    const box = document.querySelector('input');
    if (box) type(box, 'choco');
    await settle();
    expectCleanText();
  });
  it('clears recently viewed', async () => {
    storage.set('@recently_viewed:u1', JSON.stringify([{ id: 'p1', ...COOKIE }]));
    await open(HomeScreen, {}, { 'products/p1': COOKIE });
    await press(await screen.findByText('Clear'));
    await settle();
    expect(storage.get('@recently_viewed:u1')).toBe('[]');
    expect(screen.queryByText('Clear')).toBeNull();
  });
});

describe('product page', () => {
  it('says so when the product no longer exists', async () => {
    await open(ProductDetailScreen, { editCartItem: { productId: 'gone', customization: {} } });
    expect(await screen.findByText('Product not available')).toBeInTheDocument();
  });
  it('does not sell a product without a price', async () => {
    await open(ProductDetailScreen, { product: { id: 'x', name: 'Mystery', category: 'Cookies' } });
    await press('BUY NOW');
    expect(navigation.navigate).not.toHaveBeenCalled();
    expectCleanText();
  });
  it('rejects an empty weight', async () => {
    await open(ProductDetailScreen, { product: { id: 'x', ...CAKE } });
    type(screen.getByPlaceholderText('e.g. 1.5, 2, 3.5'), '');
    await press('ADD');
    expect(window.alert).toHaveBeenCalled();
    expect(toasts).toHaveLength(0);
  });
  it('shows one message per added item', async () => {
    await open(ProductDetailScreen, { product: { id: 'x', ...COOKIE } });
    await press('ADD');
    expect(toasts).toHaveLength(1);
  });
  it('refuses a huge design photo with a clear message', async () => {
    resizer.size = () => 9_000_000;
    picker.result = { canceled: false, assets: [{ uri: 'file://huge.jpg' }] };
    await open(ProductDetailScreen, { product: { id: 'x', ...CAKE } });
    const buttons = screen.getAllByText('Upload Design Reference');
    await press(buttons.at(-1));
    await settle();
    expect(window.alert.mock.calls[0][0]).toMatch(/too large/);
  });
  it('lists a product under every occasion it was given, and older ones as before', async () => {
    await open(ProductListScreen, { occasion: 'Eid', title: 'Eid' }, {
      'products/a': { ...COOKIE, name: 'Two Occasions', occasions: ['Birthday', 'Eid'], occasion: 'Birthday' },
      'products/b': { ...COOKIE, name: 'Only Birthday', occasions: ['Birthday'], description: 'Not for Eid' },
      'products/c': { ...COOKIE, name: 'Older Product', occasion: 'Eid ' },
    });
    expect(pageText()).toContain('Two Occasions');
    expect(pageText()).toContain('Older Product');
    expect(pageText()).not.toContain('Only Birthday');
  });
  it('hides an occasion without a product on the home page', async () => {
    await open(HomeScreen, {}, {
      'products/a': { ...COOKIE, occasions: ['Eid'] },
      'quick_actions/a': { label: 'Eid', emoji: '🌙', category: 'Cookies', status: 'Active' },
      'quick_actions/b': { label: 'Corporate', emoji: '💼', category: 'Cookies', status: 'Active' },
      'quick_actions/c': { label: 'Customize', emoji: '🎂', category: 'custom_builder', status: 'Active' },
    });
    await waitFor(() => expect(pageText()).toContain('Customize'));
    expect(pageText()).toContain('Eid');
    expect(pageText()).not.toContain('Corporate');
  });
  it('sorts the list by the price after discount', async () => {
    await open(ProductListScreen, {}, {
      'products/a': { ...COOKIE, name: 'Dear', price: 300 },
      'products/b': { ...COOKIE, name: 'Bargain', price: 400, discount: 50 },
    });
    await press(screen.getByTestId('icon-filter').parentElement);
    await press('Price: Low to High');
    expect(pageText().indexOf('Bargain')).toBeLessThan(pageText().indexOf('Dear'));
  });
});

describe('custom order builder', () => {
  const fillIn = async (photo) => {
    picker.result = photo ? { canceled: false, assets: [{ uri: 'file://a.jpg' }] } : { canceled: true };
    await open(CustomCakeBuilderScreen, {}, {
      'categories/c1': { name: 'Cup Cake', status: 'Active' },
      'builderConfig/cup cake': { fields: [{ name: '', type: 'select' }, { name: 'Size', type: 'select' }, { name: 'Theme' }] },
    });
    await press('Cup Cake');
    await press('Next');
    expect(screen.getByText('Size')).toBeInTheDocument(); // blank question skipped, missing options survive
    await press('Next');
    if (photo) { await press('Attach a Photo'); await settle(); }
    await press('Select Date');
    await press('Pick tomorrow');
    await press('Next');
  };
  it('saves one request with a local delivery day, even when Submit is tapped twice', async () => {
    await fillIn(true);
    const submit = screen.getByText('Submit Order Request');
    await act(async () => { fireEvent.click(submit); fireEvent.click(submit); });
    await settle(20);
    const requests = listData('customOrders');
    expect(requests).toHaveLength(1);
    expect(requests[0].deliveryDate).toBe(toLocalDateString(new Date(Date.now() + 86400000)));
    expect(requests[0].designImageUrl).toMatch(/^data:image\/jpeg/);
    expect(listData('notifications')).toHaveLength(1); // written by the server, not a second time by the phone
    expect(screen.getByText('Request Sent!')).toBeInTheDocument();
  });
  it('still reports success when only the chat message failed', async () => {
    await fillIn(false);
    failNext('add', 'messages');
    await press('Submit Order Request');
    await settle(20);
    expect(listData('customOrders')).toHaveLength(1);
    expect(screen.getByText('Request Sent!')).toBeInTheDocument();
  });
  it('lets the customer retry when saving failed', async () => {
    await fillIn(false);
    failNext('add', 'customOrders');
    await press('Submit Order Request');
    await settle(20);
    expect(window.alert).toHaveBeenCalled();
    await press('Submit Order Request');
    await settle(20);
    expect(listData('customOrders')).toHaveLength(1);
  });
});

describe('order tracking', () => {
  const ORDER = { status: 'placed', products: [], totalAmount: 500, fulfillmentType: 'delivery', deliveryDate: '2030-01-05', deliveryTime: '5 PM' };
  it('shows an order that waits for approval on the first step', async () => {
    await open(OrderTrackingScreen, { orderId: 'o1234567890' }, { 'orders/o1234567890': { ...ORDER, status: 'waiting_for_approval' } });
    expect(screen.getByText('Waiting for Approval')).toBeInTheDocument();
    expect(screen.getByText('In Progress...')).toBeInTheDocument();
    expect(pageText()).not.toContain('Today,');
  });
  it('says what has to be paid in advance and that the account comes on WhatsApp, until the money has arrived', async () => {
    const due = { ...ORDER, totalAmount: 4000, advanceRequired: 2000 };
    await open(OrderTrackingScreen, { orderId: 'o1' }, { 'orders/o1': due, 'settings/global': { paymentAccounts: 'Example Bank, PK00\nJazzCash, 0300' } });
    expect(screen.getByText('Please pay PKR 2,000 in advance')).toBeInTheDocument();
    expect(screen.getByText(/We never ask for your OTP or PIN\./)).toBeInTheDocument();
    expect(screen.getByText(/our payment account ourselves, on WhatsApp/)).toBeInTheDocument();
    expect(pageText()).not.toMatch(/JazzCash|PK00/);
    await act(async () => seed({ 'orders/o1': { ...due, advancePaid: 2000 } }));
    expect(screen.queryByText(/in advance/)).toBeNull();
  });
  it('shows money that was given back, and asks for nothing more on a cancelled order', async () => {
    await open(OrderTrackingScreen, { orderId: 'o1' }, { 'orders/o1': { ...ORDER, totalAmount: 4000, status: 'cancelled', advancePaid: 500, refunded: 1500 } });
    await press('View');
    expect(screen.getByText('Given Back to You')).toBeInTheDocument();
    expect(screen.getByText('PKR 1,500')).toBeInTheDocument();
    expect(screen.getByText('PKR 2,000')).toBeInTheDocument(); // the advance that was paid
    expect(screen.queryByText('Still to Pay')).toBeNull();
  });
  it('says "ready for pickup" for pickup orders', async () => {
    await open(OrderTrackingScreen, { orderId: 'o1' }, { 'orders/o1': { ...ORDER, fulfillmentType: 'pickup', status: 'out_for_delivery' } });
    expect(pageText()).toContain('Ready for Pickup');
    expect(pageText()).not.toContain('Out for Delivery');
  });
  it('tells the customer when the order does not exist', async () => {
    await open(OrderTrackingScreen, { orderId: 'missing' });
    expect(screen.getByText('Order not found')).toBeInTheDocument();
  });
  it('celebrates only a delivery that happens now', async () => {
    await open(OrderTrackingScreen, { orderId: 'o1' }, { 'orders/o1': { ...ORDER, status: 'delivered' } });
    expect(toasts).toHaveLength(0);
    await act(async () => seed({ 'orders/o1': ORDER }));
    await act(async () => seed({ 'orders/o1': { ...ORDER, status: 'delivered' } }));
    expect(toasts).toHaveLength(1);
  });
  it('cancels an order before the bakery accepts it, but not after', async () => {
    await open(OrderTrackingScreen, { orderId: 'o1' }, { 'orders/o1': ORDER });
    await press('Cancel Order');
    await settle();
    expect(getData('orders/o1').status).toBe('cancelled');
    await act(async () => seed({ 'orders/o1': { ...ORDER, status: 'baking' } }));
    expect(screen.queryByText('Cancel Order')).toBeNull();
  });
  it('shows custom requests without "undefined"', async () => {
    await open(OrderTrackingScreen, { orderId: 'c1', isCustomRequest: true }, { 'customOrders/c1': { status: 'cancelled', category: 'Donuts', dynamicOptions: { Filling: 'Jam' } } });
    await press('View');
    expect(screen.getByText('Jam')).toBeInTheDocument();
    expect(screen.queryByText('⏱️ Request Progress')).toBeNull();
    expectCleanText();
  });
});

describe('order history', () => {
  it('lists waiting orders as active, with weight-based item prices', async () => {
    await open(OrderHistoryScreen, {}, {
      'orders/o1': { userId: 'u1', status: 'waiting_for_approval', totalAmount: 2000, products: [{ productName: 'Truffle', productPrice: 1000, sizeMultiplier: 2, quantity: 1, isCake: true, weight: '2lb' }] },
      'customOrders/c1': { userId: 'u1', status: 'pending_review', category: 'Donuts', dynamicOptions: { Filling: 'Jam' } },
    });
    await press('Active');
    expect(screen.getByText('WAITING FOR APPROVAL')).toBeInTheDocument();
    expect(screen.getByText('Donuts • Jam')).toBeInTheDocument();
    await press(screen.getAllByText('Detail').at(pageText().indexOf('WAITING') < pageText().indexOf('Donuts') ? 0 : 1));
    expect(screen.getAllByText('PKR 2,000').length).toBeGreaterThan(1);
    expectCleanText();
  });
  it('stops loading and explains when orders cannot be read', async () => {
    failNext('listen', 'orders');
    await open(OrderHistoryScreen);
    expect(screen.getByText('Could not load your orders')).toBeInTheDocument();
  });
});

describe('account', () => {
  const edit = async (name, phone) => {
    await press(screen.getByTestId('icon-pencil').parentElement);
    type(screen.getByPlaceholderText('Full Name'), name);
    type(screen.getByPlaceholderText('Phone Number'), phone);
    await press('Save');
    await settle();
  };
  it('fills the form with the current profile and saves a clean phone number', async () => {
    await open(AccountScreen);
    await press(screen.getByTestId('icon-pencil').parentElement);
    expect(screen.getByPlaceholderText('Full Name').value).toBe(USER.name);
    await press('Cancel');
    await edit(' New Name ', '0301-7654321');
    expect(getData('users/u1')).toMatchObject({ name: 'New Name', phone: '03017654321' });
  });
  it('refuses a blank name and a wrong number', async () => {
    await open(AccountScreen);
    await edit('  ', '03001234567');
    expect(toasts.at(-1).type).toBe('error');
    expect(getData('users/u1').name).toBe(USER.name);
  });
  it('does not claim success when saving failed', async () => {
    await open(AccountScreen);
    failNext('set', 'users/u1');
    await edit('New Name', '03001234567');
    expect(toasts.map((t) => t.type)).toEqual(['error']);
  });
  it('logs out in the browser build too', async () => {
    await open(AccountScreen);
    await press('Logout');
    await settle();
    expect(window.confirm).toHaveBeenCalled();
    expect(state().currentUser).toBeNull();
  });
  it('signs a customer out as soon as the bakery blocks them', async () => {
    let auth;
    const Probe = () => { auth = useAuth(); return null; };
    signedIn();
    renderApp(<Probe />);
    await waitFor(() => expect(auth.userData?.name).toBe(USER.name));
    await act(async () => seed({ 'users/u1': { ...USER, isBlocked: true } }));
    await waitFor(() => expect(auth.currentUser).toBeNull());
    expect(toasts.at(-1).text1).toBe('Account Blocked');
  });
  it('never shows the profile of the previous account', async () => {
    let auth;
    const Probe = () => { auth = useAuth(); return null; };
    signedIn();
    renderApp(<Probe />);
    await waitFor(() => expect(auth.userData?.name).toBe(USER.name));
    const before = listenerCount();
    await act(async () => signInAs('u2'));
    await settle();
    expect(auth.userData).toBeNull();
    expect(listenerCount()).toBe(before);
  });
});

describe('saved addresses and recently viewed', () => {
  const ADDRESS = { id: 'a1', fullName: 'Test', phone: '03001234567', address: 'House 1', city: 'Lahore' };
  it('rejects a wrong phone number and deletes in the browser build', async () => {
    storage.set('@saved_addresses:u1', JSON.stringify([ADDRESS])); // saved by an older app version
    await open(SavedAddressesScreen);
    await settle();
    expect(listData('users/u1/addresses')).toMatchObject([{ fullName: 'Test', city: 'Lahore' }]);
    await press(screen.getByTestId('icon-pencil-outline').parentElement);
    type(screen.getByPlaceholderText('03001234567'), 'abcdefghijk');
    await press('Save');
    expect(toasts.at(-1).text1).toBe('Invalid Phone Number');
    await press('Cancel');
    await press(screen.getByTestId('icon-trash-outline').parentElement);
    await settle();
    expect(storage.get('@saved_addresses:u1')).toBe('[]');
    expect(listData('users/u1/addresses')).toHaveLength(0);
  });
  it('shows an address that was added on the website at once', async () => {
    await open(SavedAddressesScreen);
    const { id: _id, ...address } = ADDRESS;
    await act(async () => { seed({ 'users/u1/addresses/web1': { ...address, address: 'From the website', createdAt: new Date() } }); });
    await settle();
    expect(screen.getByText('From the website')).toBeInTheDocument();
  });
  it('does not store photo text with recently viewed products', async () => {
    await open(ProductDetailScreen, { product: { id: 'p1', ...COOKIE, image: 'data:image/png;base64,AAAA' } });
    await settle();
    expect(storage.get('@recently_viewed:u1')).not.toContain('base64');
  });
  it('opens the recently viewed page', async () => {
    storage.set('@recently_viewed:u1', JSON.stringify([{ id: 'p1' }]));
    await open(RecentlyViewedScreen, {}, { 'products/p1': COOKIE });
    expect(screen.getByText('Choco Cookie')).toBeInTheDocument();
  });
});

describe('sign up', () => {
  it('uses the same phone rule as checkout and accepts names with accents', async () => {
    await open(SignUpScreen);
    type(screen.getByPlaceholderText('John Doe'), 'Zoë Ümit');
    type(screen.getByPlaceholderText('03xx-xxxxxxx'), '1234567890123');
    await press(screen.getAllByText('Create Account').at(-1));
    expect(pageText()).toContain('Enter a valid mobile number');
    expect(pageText()).not.toContain('Enter a valid name');
  });
});

describe('reviews', () => {
  it('saves who wrote it and for which product', async () => {
    await open(HomeScreen, {}, { 'products/p1': CAKE });
    await press(screen.getByText('Add Your Review'));
    type(screen.getByPlaceholderText('Enter your name'), 'Sara');
    type(screen.getByPlaceholderText('e.g. Chocolate Cake'), ' truffle cake ');
    type(screen.getByPlaceholderText('Write your experience...'), 'Great');
    await press('Submit Review');
    await settle();
    expect(listData('reviews')[0]).toMatchObject({ userId: 'u1', productId: 'p1', isApproved: false });
  });

  it('explains missing fields and keeps the text when sending fails', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('No connection'));
    const onClose = vi.fn();
    render(<AddReviewModal visible onClose={onClose} onSubmit={onSubmit} />);
    await settle();
    await press('Submit Review');
    expect(pageText()).toContain('Please enter your name and your review.');
    type(screen.getByPlaceholderText('Enter your name'), 'Sara');
    type(screen.getByPlaceholderText('Write your experience...'), 'Lovely cake');
    await press('Submit Review');
    await settle();
    expect(pageText()).toContain('No connection');
    expect(screen.getByPlaceholderText('Write your experience...').value).toBe('Lovely cake');
    expect(onClose).not.toHaveBeenCalled();
  });
  it('shows the real age of a review', async () => {
    await addReview({ userName: ' sara ', comment: 'x' });
    expect(listData('reviews')[0].date).toBeUndefined();
    render(<ReviewCard review={{ comment: 'x', date: 'Just now', createdAt: new Date(2020, 0, 5) }} />);
    expect(screen.getByText('5 Jan 2020')).toBeInTheDocument();
  });
});

describe('notifications', () => {
  it('keeps the read mark of a broadcast per customer', async () => {
    await open(NotificationsScreen, {}, {
      'notifications/b1': { userId: 'all', title: 'Sale', body: 'x', type: 'promo', createdAt: new Date() },
      'notifications/n1': { userId: 'u1', title: 'Yours', body: 'x', type: 'order', isRead: false, createdAt: new Date() },
    });
    await press('Mark all read');
    await settle();
    expect(getData('users/u1').readBroadcasts).toEqual(['b1']);
    expect(getData('notifications/b1').isRead).toBeUndefined();
    expect(getData('notifications/n1').isRead).toBe(true);
    expect(screen.queryByText('Mark all read')).toBeNull();
  });
});

describe('chat', () => {
  it('sends the product question once, also after reopening the effect', async () => {
    const view = await open(MessageScreen, { productInfo: { name: 'Cookie', price: 0 } });
    await settle(20);
    view.rerender(<></>);
    const messages = listData('chats/chat_u1/messages').filter((m) => m.senderId === 'u1');
    expect(messages).toHaveLength(1);
    expect(messages[0].text).toContain('price on request');
  });
  it('returns the text when sending failed, and sends once on a double tap', async () => {
    await open(MessageScreen);
    await settle(20);
    const box = screen.getByPlaceholderText('Type a message...');
    type(box, 'Hello');
    failNext('add', 'messages');
    await press('➤');
    await settle();
    expect(screen.getByPlaceholderText('Type a message...').value).toBe('Hello');
    const send = screen.getByText('➤');
    await act(async () => { fireEvent.click(send); fireEvent.click(send); });
    await settle();
    expect(listData('chats/chat_u1/messages').filter((m) => m.text === 'Hello')).toHaveLength(1);
  });
  it('stops listening when the screen closes', async () => {
    signedIn();
    const view = renderApp(<></>);
    await settle();
    const before = listenerCount();
    view.unmount();
    const chat = await open(MessageScreen);
    await settle(20);
    expect(listenerCount()).toBeGreaterThan(before);
    chat.unmount();
    await settle(20);
    expect(listenerCount()).toBe(0);
  });
  it('shares an order that has missing fields', async () => {
    await open(MessageScreen, {}, { 'orders/o1': { userId: 'u1', status: 'waiting_for_approval', createdAt: new Date() } });
    await settle(20);
    await press('📎');
    await press('Share Order');
    await settle();
    await press(screen.getAllByText('Share Order').at(-1));
    await settle();
    expect(listData('chats/chat_u1/messages').some((m) => m.orderInfo?.orderId === 'o1')).toBe(true);
  });
});

describe('network banner', () => {
  it('stays hidden while the connection is not known yet', async () => {
    render(<NetworkBanner />);
    await act(async () => emitNetwork({ isConnected: null, isInternetReachable: null }));
    expect(pageText()).not.toContain('No internet');
    await act(async () => emitNetwork({ isConnected: false, isInternetReachable: false }));
    expect(pageText()).toContain('No internet');
  });
});

it('does not write the push token again and again', async () => {
  await open(HomeScreen);
  await settle(50);
  expect(callsTo('update', 'users/u1').length + callsTo('set', 'users/u1').length).toBeLessThan(2);
});
