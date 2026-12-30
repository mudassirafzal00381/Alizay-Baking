// Stage 7 in the admin panel: areas, slots, food facts, WhatsApp messages and the visit report
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getData, listData } from '../fakes/store.js';
import { prepareDelivery } from '../../src/utils/deliverySettings';
import { getVisitReport } from '../../src/utils/metrics';
import { buildSlip } from '../../src/utils/slips';
import { customerLink, riderLink } from '../../src/utils/whatsapp';
import { todayString } from '../../src/utils/format';
import { openPage } from './helpers.jsx';

const SHOP = {
  storeName: 'Alizay Baking', customPricingTiers: [{ id: 't', name: 'Basic', price: 1000 }],
  deliveryZones: [{ name: 'Saddar', fee: 100, freeAbove: 0 }], deliverySlots: [{ from: '10:00', to: '13:00', limit: 1 }],
};
const ORDER = {
  userId: 'u1', userName: 'Sara', userPhone: '0300-1234567', status: 'out_for_delivery', orderNumber: 'AB-1001', totalAmount: 2000, advancePaid: 500, createdAt: new Date(),
  deliveryAddress: 'House 1', deliveryArea: 'Saddar', deliveryCity: 'Rawalpindi', landmark: 'Near the mosque', mapLink: 'https://maps.app.goo.gl/AbC', deliveryDate: todayString(), deliveryTime: '10:00 AM - 1:00 PM', slot: '10:00-13:00',
  products: [{ productName: 'Truffle', productPrice: 1000, sizeMultiplier: 2, quantity: 1, eggless: true }],
};

describe('delivery settings', () => {
  const form = (extra) => prepareDelivery({ deliveryZones: [], deliverySlots: [], customLeadHours: '', ...extra });
  it.each([
    ['needs a name', { deliveryZones: [{ name: ' ', fee: 1 }] }],
    ['twice', { deliveryZones: [{ name: 'A', fee: 1 }, { name: 'a', fee: 2 }] }],
    ['whole rupees', { deliveryZones: [{ name: 'A', fee: '' }] }],
    ['whole rupees', { deliveryZones: [{ name: 'A', fee: -5 }] }],
    ['must end after', { deliverySlots: [{ from: '13:00', to: '10:00' }] }],
    ['overlaps', { deliverySlots: [{ from: '10:00', to: '13:00' }, { from: '12:00', to: '14:00' }] }],
    ['whole number', { deliverySlots: [{ from: '10:00', to: '13:00', limit: 1.5 }] }],
    ['0 to 720 hours', { customLeadHours: 721 }],
    ['at least 24 hours', { customLeadHours: 12 }],
    ['0 to 720 hours', { weddingLeadHours: -1 }],
    ['from 1 to 365', { eventDays: 0 }],
    ['from 1 to 365', { orderDays: 1.5 }],
    ['most orders per day', { maxOrdersPerDay: -2 }],
    ['needs a date', { closedDates: [{ date: '', reason: 'Eid' }] }],
    ['list twice', { closedDates: [{ date: '2027-01-01' }, { date: '2027-01-01' }] }],
  ])('refuses: %s', (words, extra) => expect(form(extra).problem).toContain(words));

  it('are typed in and saved', async () => {
    const user = userEvent.setup();
    await openPage('/settings', { docs: { 'settings/global': { ...SHOP, deliveryZones: [], deliverySlots: [] } } });
    await user.click(screen.getByText('Add Area'));
    await user.type(screen.getByLabelText('Area 1'), 'Saddar');
    await user.type(screen.getByLabelText('Charges (PKR) 1'), '120');
    await user.click(screen.getByText('Add Slot'));
    fireEvent.change(screen.getByLabelText('From 1'), { target: { value: '10:00' } });
    fireEvent.change(screen.getByLabelText('To 1'), { target: { value: '13:00' } });
    await user.type(screen.getByLabelText('Most Orders 1'), '5');
    await user.click(screen.getByText('Add Closed Day'));
    fireEvent.change(screen.getByLabelText('Date 1'), { target: { value: '2027-03-20' } });
    await user.type(screen.getByLabelText('Reason 1'), 'Eid');
    await user.type(screen.getByLabelText('Preparation Time of Wedding Cakes (hours)'), '96');
    await user.type(screen.getByLabelText('Normal Orders: Days Ahead'), '14');
    await user.type(screen.getByLabelText('Most Orders per Day'), '20');
    await user.click(screen.getByText(/Save (All )?Settings|Save Changes/));
    await waitFor(() => expect(getData('settings/global')).toMatchObject({ deliveryZones: [{ name: 'Saddar', fee: 120, freeAbove: 0 }], deliverySlots: [{ from: '10:00', to: '13:00', limit: 5 }],
      closedDates: [{ date: '2027-03-20', reason: 'Eid' }], weddingLeadHours: 96, orderDays: 14, maxOrdersPerDay: 20, defaultLeadHours: '', eventDays: '' }));
  });
});

it('saves food facts, but never eggless together with egg', async () => {
  const user = userEvent.setup();
  await openPage('/products', { docs: { 'categories/c': { name: 'Cakes', status: 'Active' }, 'products/p': { name: 'Truffle', category: 'Cakes', price: 1000, stock: 5, image: 'data:image/png;base64,AAAA' } } });
  await user.click((await screen.findAllByTitle(/edit/i))[0]);
  await user.click(screen.getByLabelText('Egg'));
  await user.click(screen.getByLabelText('Eggless'));
  await user.type(screen.getByLabelText('Preparation Time'), '24');
  await user.selectOptions(screen.getByLabelText('Price Unit'), 'lb');
  const save = screen.getByText(/Save Changes|Update Product/);
  await user.click(save);
  expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('cannot be eggless'));
  await user.click(screen.getByLabelText('Egg'));
  await user.click(screen.getByLabelText('Milk'));
  await user.click(save);
  await waitFor(() => expect(getData('products/p')).toMatchObject({ eggless: true, halal: false, allergens: ['Milk'], leadHours: 24 }));
});

it('takes the charge of the area for an order typed in by hand, and shows how full a slot is', async () => {
  const user = userEvent.setup();
  await openPage('/orders', { docs: { 'settings/global': SHOP, 'products/cake': { name: 'Truffle Cake', category: 'Cakes', price: 1000 }, 'orders/one': { ...ORDER, status: 'confirmed' } } });
  await user.click(await screen.findByText('Add Order'));
  await screen.findByText(/Truffle Cake \(/);
  await user.click(screen.getByLabelText(/Phone call|^.*Phone$/));
  await user.type(screen.getByLabelText('Customer name'), 'Bilal');
  await user.type(screen.getByLabelText('Mobile number'), '0300-7654321');
  await user.selectOptions(screen.getByLabelText('Product 1'), 'cake');
  await user.selectOptions(screen.getByLabelText('Delivery or pickup'), 'delivery');
  await user.type(screen.getByLabelText('Address'), 'House 2');
  await user.selectOptions(await screen.findByLabelText('Area'), 'Saddar');
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: todayString() } });
  await user.selectOptions(screen.getByLabelText('Time slot'), '10:00-13:00');
  expect(screen.getByText(/10:00 AM - 1:00 PM \(1 of 1 order\)/)).toBeInTheDocument();
  await user.click(screen.getByText('Save Order'));
  await waitFor(() => expect(listData('orders')).toHaveLength(2));
  expect(listData('orders').find((item) => item.userName === 'Bilal')).toMatchObject({ deliveryArea: 'Saddar', deliveryFee: 100, totalAmount: 1100, slot: '10:00-13:00' });
});

describe('WhatsApp', () => {
  it('writes only to customers who said yes, with the money to keep ready', () => {
    expect(customerLink(ORDER)).toBe('');
    const link = new URL(customerLink({ ...ORDER, whatsappUpdates: true }));
    expect(link.pathname).toBe('/923001234567');
    expect(link.searchParams.get('text')).toMatch(/PKR 1,500 ready/);
    expect(customerLink({ ...ORDER, source: 'admin', channel: 'whatsapp' })).not.toBe('');
  });
  // The account is not on the website, so the customer gets it here
  it('sends the payment account only while an advance is open', () => {
    const due = { ...ORDER, whatsappUpdates: true, status: 'confirmed', totalAmount: 4000, advanceRequired: 2000, advancePaid: 0 };
    const text = (order) => new URL(customerLink(order, { paymentAccounts: 'Example Bank, PK00' })).searchParams.get('text');
    expect(text(due)).toMatch(/Advance to pay: PKR 2,000\nExample Bank, PK00\nWe never ask for your OTP or PIN\./);
    for (const change of [{ advancePaid: 2000 }, { advanceRequired: 0 }, { status: 'cancelled' }]) expect(text({ ...due, ...change })).not.toContain('Example Bank');
  });
  it('gives the rider the way and the amount, and nothing for a pickup', () => {
    const text = new URL(riderLink(ORDER)).searchParams.get('text');
    for (const part of ['House 1, Saddar, Rawalpindi', 'Landmark: Near the mosque', 'https://maps.app.goo.gl/AbC', 'To collect: PKR 1,500']) expect(text).toContain(part);
    expect(riderLink({ ...ORDER, fulfillmentType: 'pickup' })).toBe('');
  });
  it('shows area, landmark and map in the details, and never opens another link', async () => {
    const user = userEvent.setup();
    const view = await openPage('/orders', { docs: { 'orders/one': ORDER } });
    await user.click(screen.getByTitle('View Details'));
    expect(screen.getByText(/did not ask for WhatsApp/)).toBeVisible();
    expect(screen.getByText(/Landmark: Near the mosque/)).toBeVisible();
    expect(screen.getByText('EGGLESS')).toBeVisible();
    expect(screen.getByText(/Open map/)).toHaveAttribute('href', ORDER.mapLink);
    view.unmount();
    await openPage('/orders', { docs: { 'orders/one': { ...ORDER, mapLink: 'https://evil.example/x' } } });
    await user.click(screen.getByTitle('View Details'));
    expect(screen.queryByText(/Open map/)).toBeNull();
  });
  it('is on the slips', () => {
    expect(buildSlip(ORDER, 'kitchen')).toContain('EGGLESS');
    expect(buildSlip(ORDER, 'delivery')).toContain('Near the mosque');
  });
});

describe('from visit to order', () => {
  const at = (day) => new Date(`${day}T12:00:00`);
  const order = (day, extra) => ({ userId: 'guest', userPhone: '03001234567', source: 'website', status: 'delivered', createdAt: at(day), ...extra });
  it('counts repeat and cancelled orders per source and place', () => {
    const { sources, places } = getVisitReport([
      order('2026-12-01'), order('2026-12-10', { campaign: { source: 'ig' } }), order('2026-12-11', { status: 'cancelled' }),
      order('2026-12-12', { userPhone: '03009999999' }), order('2026-12-13', { source: 'admin', channel: 'phone', userPhone: '+92 300 1234567' }),
    ], [{ website_visit: 10, instagram_visit: 4, direct_visit: 6 }, { website_visit: 5, android_cart: 2, direct_visit: 5 }], '2026-12-09', '2026-12-31');
    const of = (rows, key) => rows.find((row) => row.key === key);
    expect(of(sources, 'website')).toMatchObject({ visit: 15, orders: 3, repeat: 1, cancelled: 1 });
    expect(of(sources, 'android')).toMatchObject({ cart: 2, orders: 0 });
    expect(of(sources, 'phone')).toMatchObject({ visit: null, orders: 1, repeat: 1 });
    expect(of(places, 'instagram')).toMatchObject({ visit: 4, orders: 1, repeat: 1 });
    expect(of(places, 'direct')).toMatchObject({ visit: 11, orders: 2, cancelled: 1 });
  });
  it('is on the dashboard, only for the chosen days', async () => {
    vi.spyOn(console, 'error');
    await openPage('/', { docs: { [`visitCounts/${todayString()}`]: { total: 7, website_visit: 7, direct_visit: 7 }, 'visitCounts/2020-01-01': { total: 90, website_visit: 90 } } });
    const table = await screen.findByRole('table', { name: 'Source' });
    expect(within(within(table).getByText(/Website/).closest('tr')).getAllByRole('cell')[0]).toHaveTextContent('7');
  });
});

describe('orders of guests', () => {
  const GUEST = { ...ORDER, userId: 'guest', status: 'awaiting_confirmation', confirmBy: 'whatsapp', source: 'website', phoneVerified: false, totalAmount: 5000, advancePaid: 0, advanceRequired: 2500, products: [{ productName: 'Truffle', quantity: 1 }] };
  it('can be confirmed on WhatsApp with one tap, by the bakery itself', () => {
    const text = new URL(customerLink(GUEST)).searchParams.get('text');
    expect(text).toMatch(/Delivery: .*10:00 AM.*Total: PKR 5,000, advance PKR 2,500.*answer YES/s);
    expect(customerLink({ ...GUEST, confirmBy: 'call' })).toBe('');
  });
  it('show how to confirm them and the steps of the advance', async () => {
    const user = userEvent.setup();
    await openPage('/orders', { docs: { 'orders/one': GUEST } });
    await user.click(screen.getByTitle('View Details'));
    expect(screen.getByText(/Order without a login/)).toBeVisible();
    expect(screen.getAllByText('Pending').length).toBeGreaterThan(0);
    await user.click(screen.getByText('Customer Says It Is Sent'));
    await waitFor(() => expect(getData('orders/one').depositReportedBy).toBe('me'));
    expect(getData('orders/one').advancePaid).toBe(0);
  });
  it('get the price of a custom cake outside the chat', async () => {
    const user = userEvent.setup();
    await openPage('/custom-orders', { docs: { 'customOrders/r': { orderNumber: 'AB-1050', userId: 'guest', userName: 'Omar', userPhone: '03334445555', confirmBy: 'whatsapp', status: 'pending_review', category: 'Cakes', deliveryDate: '2027-01-20', createdAt: new Date() } } });
    await user.click(await screen.findByTitle(/No chat/));
    await user.type(screen.getByLabelText('Your Price (PKR)'), '4500');
    await user.click(screen.getByText('Save Price'));
    const link = await screen.findByText('Open WhatsApp with this price');
    expect(new URL(link.href).searchParams.get('text')).toContain('PKR 4,500');
    expect(getData('customOrders/r')).toMatchObject({ quotePrice: 4500, status: 'quote_sent' });
    expect(listData('chats')).toHaveLength(0);
  });
});

it('saves the one delivery charge, the map and the answer times, and refuses wrong ones', async () => {
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
  const user = userEvent.setup();
  await openPage('/settings', { docs: { 'settings/global': { storeName: 'Shop' } } });
  await user.type(await screen.findByLabelText('Delivery Charge (PKR)'), '250');
  await user.type(screen.getByLabelText('Google Maps Link of the Bakery'), 'https://evil.example/maps');
  await user.click(screen.getByRole('button', { name: 'Save Settings' }));
  await waitFor(() => expect(alert).toHaveBeenCalledWith(expect.stringContaining('Google Maps link must start')));
  await user.clear(screen.getByLabelText('Google Maps Link of the Bakery'));
  await user.type(screen.getByLabelText('Google Maps Link of the Bakery'), 'https://maps.app.goo.gl/AbC');
  await user.click(screen.getByRole('button', { name: 'Save Settings' }));
  await waitFor(() => expect(getData('settings/global')).toMatchObject({ deliveryFee: 250, mapsLink: 'https://maps.app.goo.gl/AbC', replyFrom: '08:00', replyTo: '22:00' }));
});
