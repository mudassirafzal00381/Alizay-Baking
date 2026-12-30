// Stage 7 in the app: areas, time slots, preparation time, map pin, WhatsApp and food facts
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { Platform } from 'react-native';
import CheckoutScreen from '../../customer-app/src/screens/cart/CheckoutScreen';
import { foodFacts } from '../../customer-app/src/utils/shopWords';
import { placeOf } from '../../customer-app/src/utils/places';
import { toLocalDateString } from '../../customer-app/src/utils/date';
import { getData, listData, seed } from '../fakes/store.js';
import { toasts } from '../stubs/toast.js';
import { COOKIE, cartItem, morning, renderApp, saveCart, signedIn } from './helpers';

const press = async (text) => { await act(async () => { fireEvent.click(screen.getByText(text)); }); };
const fill = (placeholder, value) => fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
const inDays = (days) => toLocalDateString(new Date(Date.now() + days * 86400000));
const SHOP = {
  deliveryZones: [{ name: 'Saddar', fee: 100, freeAbove: 0 }, { name: 'Bahria', fee: 300, freeAbove: 5000 }],
  deliverySlots: [{ from: '10:00', to: '13:00', limit: 1 }, { from: '16:00', to: '19:00', limit: 0 }],
};
const open = async (settings = SHOP, product = COOKIE) => {
  signedIn();
  seed({ 'products/p1': { ...COOKIE, ...product }, 'settings/global': settings });
  saveCart([cartItem('p1', COOKIE, { quantity: 2 })]);
  renderApp(<CheckoutScreen />);
  await screen.findByText('Continue');
  const inputs = [...document.querySelectorAll('input, textarea')];
  const type = (re, value) => fireEvent.change(inputs.find((item) => re.test(item.placeholder)), { target: { value } });
  type(/name|doe/i, 'Sara');
  type(/03/, '0300-1234567');
  if (settings.deliveryZones) await screen.findByText('Saddar');
  type(/street|house/i, 'House 1');
  type(/muzaffargarh/i, 'Lahore');
};
beforeEach(() => { toasts.length = 0; morning(); });
afterAll(() => vi.useRealTimers());

describe('checkout with areas and time slots', () => {
  it('asks for the area and orders with its charge, slot, landmark and pin', async () => {
    await open();
    await press('Continue');
    expect(screen.queryByText('When should we deliver?')).toBeNull(); // no area yet
    await press('Bahria');
    fill('e.g. Opposite the school', 'Near the mosque');
    fill('https://maps.app.goo.gl/...', 'My home https://maps.app.goo.gl/AbC123');
    await press(/Write to me on WhatsApp/);
    await press('Continue');
    await press(/Tomorrow/);
    await press(/4:00 PM - 7:00 PM/);
    await press('Continue');
    await press('Cash on Delivery');
    await press(/Place Order/);
    await waitFor(() => expect(listData('orders')).toHaveLength(1));
    expect(listData('orders')[0]).toMatchObject({
      deliveryArea: 'Bahria', deliveryFee: 300, totalAmount: 700, slot: '16:00-19:00', deliveryTime: '4:00 PM - 7:00 PM',
      landmark: 'Near the mosque', mapLink: 'https://maps.app.goo.gl/AbC123', whatsappUpdates: true,
    });
    expect(listData('users/u1/addresses')[0]).toMatchObject({ area: 'Bahria', landmark: 'Near the mosque' });
  });

  it('writes on WhatsApp only when the customer ticked it, and refuses a link that is no map', async () => {
    await open();
    await press('Saddar');
    fill('https://maps.app.goo.gl/...', 'https://evil.example/maps');
    await press('Continue');
    expect(toasts.at(-1).text1).toBe('Google Maps Link');
    fill('https://maps.app.goo.gl/...', '');
    await press('Continue');
    await press(/Tomorrow/);
    await press(/4:00 PM - 7:00 PM/);
    await press('Continue');
    await press('Cash on Delivery');
    await press(/Place Order/);
    await waitFor(() => expect(listData('orders')).toHaveLength(1));
    expect(listData('orders')[0].whatsappUpdates).not.toBe(true);
  });

  it('does not offer a full slot', async () => {
    await open();
    seed({ 'orders/other': { status: 'confirmed', deliveryDate: inDays(3), slot: '10:00-13:00', userId: 'u9' } });
    await press('Saddar');
    await press('Continue');
    // not tomorrow: the server remembers its last answer about a day for 30 seconds
    await act(async () => { fireEvent.click(screen.getAllByText(/\n\d+$/, { normalizer: (text) => text })[2]); }); // today is too soon and not in this list
    expect(await screen.findByText('Full')).toBeInTheDocument();
    await press(/10:00 AM - 1:00 PM/);
    await press('Continue');
    expect(toasts.at(-1).text2).toMatch(/one of the free times/);
  });

  it('never sends the pin and landmark of an old address with a new one', async () => {
    seed({ 'users/u1/addresses/a1': { fullName: 'Sara', phone: '03001234567', address: 'Old house', city: 'Lahore', area: 'Saddar', landmark: 'Old school', mapLink: 'https://maps.app.goo.gl/Old', createdAt: new Date(0) } });
    signedIn();
    seed({ 'products/p1': COOKIE, 'settings/global': SHOP });
    saveCart([cartItem('p1', COOKIE)]);
    renderApp(<CheckoutScreen />);
    await screen.findByText('Saddar');
    await waitFor(() => expect(screen.getByDisplayValue('Old school')).toBeInTheDocument());
    fireEvent.change(screen.getByDisplayValue('Old house'), { target: { value: 'New house' } });
    expect(screen.queryByDisplayValue('Old school')).toBeNull();
    expect(screen.queryByDisplayValue('https://maps.app.goo.gl/Old')).toBeNull();
  });

  it('takes no typed time when the bakery is closed', async () => {
    await open({ openTime: '09:00', closeTime: '21:00' });
    await waitFor(() => press('Continue'));
    await press(/Tomorrow/);
    fill('e.g. 05:30 PM', '3 AM');
    await press('Continue');
    expect(toasts.at(-1)).toMatchObject({ text1: 'Another Time, Please', text2: expect.stringContaining('9:00 AM to 9:00 PM') });
    fill('e.g. 05:30 PM', '5 PM');
    await press('Continue');
    expect(screen.getByText('Cash on Delivery')).toBeInTheDocument();
  });

  it('says how long a product needs', async () => {
    await open({}, { leadHours: 72 }); // tomorrow and the day after are switched off
    await press('Continue');
    expect(await screen.findByText(/This order needs 3 days/)).toBeInTheDocument();
    expect(screen.getByText(/Tomorrow/)).toHaveTextContent('Too soon');
    await press(/Tomorrow/);
    fill('e.g. 05:30 PM', '05:30 PM');
    await press('Continue');
    expect(toasts.at(-1).text1).toBe('Selection Required');
  });
});

it('shows only food facts that the bakery entered', () => {
  expect(foodFacts({})).toMatchObject({ badges: [], ingredients: '', contains: '', without: '', storage: '', lead: 'Please order at least 24 hours ahead.' });
  expect(foodFacts({}).unknown).toContain('Nuts'); // unknown is said, never guessed
  expect(foodFacts({ category: 'Wedding Cakes' }).lead).toBe('Please order at least 3 days ahead.');
  expect(foodFacts({}, { defaultLeadHours: 0 }).lead).toBe('');
  expect(foodFacts({ eggless: true, halal: true, allergens: ['Milk', 'x'], leadHours: 24 })).toMatchObject({
    badges: ['Eggless', 'Halal ingredients'], ingredients: '', contains: 'Milk', without: 'Egg', unknown: 'Wheat (gluten), Nuts, Peanuts, Soy, Sesame', lead: 'Please order at least 24 hours ahead.',
  });
  expect(foodFacts({ eggless: true, allergens: ['Egg'] }).badges).toEqual([]);
});

it('puts every link into the fixed list of places', () => {
  expect(['', 'IG', 'fb', 'google_ads', 'wa', 'qr', 'newsletter', 'constructor'].map(placeOf)).toEqual(['direct', 'instagram', 'facebook', 'google', 'whatsapp', 'box', 'other', 'other']);
});

it('counts a step once per start, without anything about the customer', async () => {
  const before = Platform.OS;
  vi.resetModules();
  const { Platform: fresh } = await import('react-native');
  fresh.OS = 'android';
  const { countStep } = await import('../../customer-app/src/utils/steps');
  countStep('cart');
  countStep('cart');
  await waitFor(() => expect(listData('visitCounts')).toHaveLength(1));
  const { id: _id, ...counts } = listData('visitCounts')[0];
  expect(counts).toEqual({ total: 1, android_cart: 1, direct_cart: 1 });
  fresh.OS = before;
  expect(getData('visitCounts/none')).toBeUndefined();
});
