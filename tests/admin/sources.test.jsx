// Stage 2 in the admin panel: where orders come from, live list, orders typed in by hand,
// history, export and slips.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRequire } from 'node:module';
import { failNext, getData, listData, seed } from '../fakes/store.js';
import { getSourceReport } from '../../src/utils/metrics';
import { ordersToCsv } from '../../src/utils/csv';
import { buildSlip } from '../../src/utils/slips';
import { feeFor } from '../../customer-app/src/utils/delivery.js';
import { lineTotal } from '../../src/utils/pricing';
import { getSourceKey, sourceLabel } from '../../src/utils/orderSource';
import { openPage } from './helpers.jsx';

const serverPrices = createRequire(import.meta.url)('../../functions/orderTotals.js');
const order = (extra = {}) => ({
  userId: 'u1', userName: 'Sara', userPhone: '03001234567', status: 'placed', totalAmount: 2150, deliveryFee: 150, deliveryAddress: 'House 1',
  products: [{ productName: 'Truffle', productPrice: 1000, sizeMultiplier: 2, quantity: 1, customization: { size: '2lb' } }],
  createdAt: new Date(Date.now() - 3600000), ...extra,
});
const FROM_EVERYWHERE = {
  'orders/web': order({ userName: 'Wania', source: 'website', orderNumber: 'AB-1001' }),
  'orders/android': order({ userName: 'Anum', source: 'android', orderNumber: 'AB-1002' }),
  'orders/ios': order({ userName: 'Iqra', source: 'ios', orderNumber: 'AB-1003' }),
  'orders/whatsapp': order({ userName: 'Wajid', source: 'admin', channel: 'whatsapp', orderNumber: 'AB-1004' }),
  'orders/phone': order({ userName: 'Parveen', source: 'admin', channel: 'phone', orderNumber: 'AB-1005' }),
  'orders/shop': order({ userName: 'Kiran', source: 'admin', channel: 'walk_in', orderNumber: 'AB-1006' }),
  'orders/unsure': order({ userName: 'Usman', source: 'unverified', claimedPlatform: 'android', orderNumber: 'AB-1007' }),
  'orders/oldorder1': order({ userName: 'Omar' }),
};
const LABELS = { Wania: 'Website', Anum: 'Android', Iqra: 'iPhone', Wajid: 'WhatsApp', Parveen: 'Phone', Kiran: 'Walk-in', Usman: 'Android (not verified)', Omar: 'Purana order' };
const rowOf = (name) => screen.getAllByText(name).find((item) => item.closest('tr')).closest('tr');

describe('source of an order', () => {
  it('shows a badge with a word on every order in the list', async () => {
    await openPage('/orders', { docs: FROM_EVERYWHERE });
    for (const [name, label] of Object.entries(LABELS)) expect(within(rowOf(name)).getByText(label)).toBeVisible();
  });

  it('filters by source', async () => {
    const user = userEvent.setup();
    await openPage('/orders', { docs: FROM_EVERYWHERE });
    await user.selectOptions(screen.getByLabelText('Filter by source'), 'whatsapp');
    expect(screen.getByText('Wajid')).toBeVisible();
    expect(screen.queryByText('Parveen')).toBeNull();
    await user.selectOptions(screen.getByLabelText('Filter by source'), 'old');
    expect(screen.getByText('Omar')).toBeVisible();
    expect(screen.queryByText('Wajid')).toBeNull();
  });

  it('shows it in the details, the search and the custom requests', async () => {
    const user = userEvent.setup();
    const view = await openPage('/orders?search=AB-1003', { docs: { ...FROM_EVERYWHERE, 'customOrders/r1': { userId: 'u1', userName: 'Rabia', source: 'ios', orderNumber: 'AB-1010', status: 'pending_review', createdAt: new Date(0) } } });
    expect(screen.queryByText('Wania')).toBeNull();
    await user.click(screen.getByTitle('View Details'));
    expect(within(screen.getByText('Order Details').parentElement).getByText('iPhone')).toBeVisible();
    view.unmount();
    const search = await openPage('/search?q=ab-1002');
    expect(screen.getByText('Android')).toBeVisible();
    expect(screen.getByText('#AB-1002')).toBeVisible();
    search.unmount();
    await openPage('/custom-orders');
    expect(within(rowOf('Rabia')).getByText('iPhone')).toBeVisible();
    expect(within(rowOf('Rabia')).getByText(/AB-1010/)).toBeVisible();
  });

  it('never guesses', () => {
    expect(getSourceKey({})).toBe('old');
    expect(getSourceKey({ source: 'toString' })).toBe('unverified');
    expect(getSourceKey({ source: 'admin' })).toBe('unverified');
    expect(sourceLabel({ source: 'unverified', claimedPlatform: 'constructor' })).toBe('Not verified');
  });
});

describe('new orders', () => {
  it('appear without a refresh and stay "New" until somebody opens them', async () => {
    const user = userEvent.setup();
    await openPage('/orders', { docs: { 'orders/first': order({ openedAt: new Date() }) } });
    expect(screen.queryByText('New')).toBeNull();
    await act(async () => { seed({ 'orders/fresh': order({ userName: 'Fresh', source: 'android', orderNumber: 'AB-1011', createdAt: new Date() }) }); });
    await waitFor(() => expect(rowOf('Fresh')).toBeVisible());
    expect(within(rowOf('Fresh')).getByText('New')).toBeVisible();
    await user.click(within(rowOf('Fresh')).getByTitle('View Details'));
    await waitFor(() => expect(getData('orders/fresh')).toMatchObject({ openedBy: 'me' }));
    await waitFor(() => expect(within(rowOf('Fresh')).queryByText('New')).toBeNull());
  });

  describe('alerts', () => {
    const shown = [];
    let tones;
    beforeEach(() => {
      localStorage.clear();
      shown.length = 0;
      tones = 0;
      window.Notification = class { static permission = 'granted'; constructor(title, options) { shown.push(`${title} | ${options.body}`); } };
      const gain = { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: () => {} };
      window.AudioContext = class { currentTime = 0; state = 'running'; destination = {}; createGain() { return gain; } createOscillator() { tones += 1; return { frequency: {}, connect: () => gain, start() {}, stop() {} }; } };
    });

    it('tell about it on every page, with sound and a browser notification', async () => {
      const user = userEvent.setup();
      await openPage('/reviews', { docs: { 'orders/first': order() } });
      expect(screen.queryByText(/New order/)).toBeNull(); // not for orders that were there already
      await user.click(screen.getByLabelText(/Sound and notifications/));
      tones = 0;
      await act(async () => { seed({ 'orders/fresh': order({ source: 'ios', orderNumber: 'AB-1012', createdAt: new Date() }) }); });
      expect(await screen.findByText(/#AB-1012/)).toBeVisible();
      expect(shown).toEqual(['New order AB-1012 | Sara · iPhone']);
      expect(tones).toBe(3);
      await user.click(screen.getByText('Open'));
      expect(window.location.search).toBe('?search=fresh');
    });

    it('are silent when turned off, for own orders and after a deleted order', async () => {
      await openPage('/reviews', { docs: { 'orders/first': order() } });
      await act(async () => { seed({ 'orders/typed': order({ source: 'admin', channel: 'phone', createdAt: new Date() }) }); });
      await act(async () => { seed({ 'orders/late': order({ userName: 'Earlier', createdAt: new Date(Date.now() - 86400000) }) }); }); // comes back into the list
      expect(screen.queryByText(/New order/)).toBeNull();
      await act(async () => { seed({ 'customOrders/req': { userName: 'Rabia', status: 'pending_review', createdAt: new Date() } }); });
      expect(await screen.findByText(/New custom cake request/)).toBeVisible();
      expect(shown).toEqual([]);
    });
  });
});

describe('adding an order by hand', () => {
  const MENU = {
    'products/cake': { name: 'Truffle Cake', category: 'Cakes', price: 1000, discount: 10 },
    'products/gone': { name: 'Sold Out Cake', category: 'Cakes', price: 1000, stock: 0 },
  };
  const fill = async (user) => {
    await user.click(await screen.findByText('Add Order'));
    await screen.findByText(/Truffle Cake/);
    await user.click(screen.getByLabelText(/WhatsApp/));
    await user.type(screen.getByLabelText('Customer name'), 'Bilal');
    await user.type(screen.getByLabelText('Mobile number'), '0300-7654321');
    await user.selectOptions(screen.getByLabelText('Product 1'), 'cake');
    fireEvent.change(screen.getByLabelText('Weight (lb)'), { target: { value: '2' } });
    await user.type(screen.getByLabelText('Time'), '5 PM');
  };

  it.each(['owner', 'staff'])('%s saves a WhatsApp order with the price of the menu, once on a double-click', async (role) => {
    const user = userEvent.setup();
    await openPage('/orders', { role, docs: MENU });
    await fill(user);
    expect(screen.queryByText(/Sold Out Cake/)).toBeNull();
    await user.click(screen.getByText('Add another item'));
    await user.selectOptions(screen.getByLabelText('Product 2'), 'custom');
    await user.type(screen.getByLabelText('Item name'), 'Candles');
    await user.type(screen.getByLabelText('Price of one (PKR)'), '50');
    expect(screen.getByText(/Total: PKR 1,850/)).toBeVisible();
    const button = screen.getByText('Save Order');
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Order AB-1001 has been saved.'));
    expect(listData('orders')).toHaveLength(1);
    expect(listData('orders')[0]).toMatchObject({ source: 'admin', channel: 'whatsapp', userName: 'Bilal', userPhone: '03007654321', totalAmount: 1850, status: 'confirmed' });
    await waitFor(() => expect(within(rowOf('Bilal')).getByText('WhatsApp')).toBeVisible());
  });

  it('tries again after a lost answer without a second order', async () => {
    const user = userEvent.setup();
    await openPage('/orders', { docs: MENU });
    await fill(user);
    failNext('answer', 'placeOrder');
    await user.click(screen.getByText('Save Order'));
    expect(await screen.findByRole('alert')).toHaveTextContent('No answer from the server');
    await user.click(screen.getByText('Save Order'));
    await waitFor(() => expect(window.alert).toHaveBeenCalled());
    expect(listData('orders')).toHaveLength(1);
  });

  it('says what is missing, and shows what the server refuses', async () => {
    const user = userEvent.setup();
    await openPage('/orders', { docs: MENU });
    await user.click(screen.getByText('Add Order'));
    await user.click(screen.getByText('Save Order'));
    expect(screen.getByRole('alert')).toHaveTextContent('where this order came from');
    await user.click(screen.getByText('Cancel'));
    await fill(user);
    seed({ 'products/cake': { ...MENU['products/cake'], price: 1500 } }); // changed while the form was open
    await user.click(screen.getByText('Save Order'));
    expect(await screen.findByText(/prices have changed/)).toBeVisible();
    expect(listData('orders')).toHaveLength(0);
  });

  it('uses the same prices as the server', () => {
    for (const product of [{ category: 'Cakes', price: 999, discount: 7 }, { category: 'Cup cakes', price: '90' }, { category: 'Cookies', price: 200, discount: 500 }]) {
      for (const size of ['0.5lb', '2.5lb', '1pc']) expect(lineTotal(product, size, 3)).toBe(serverPrices.lineTotal(product, size, 3));
    }
    for (const subtotal of [0, 2999, 3000]) {
      for (const type of ['pickup', 'delivery']) expect(feeFor({}, subtotal, type)).toBe(serverPrices.deliveryFeeFor(subtotal, type));
    }
  });
});

describe('history', () => {
  it('saves who changed the status, and shows it in the details', async () => {
    const user = userEvent.setup();
    await openPage('/orders', { role: 'staff', docs: { 'orders/order0001': order() } });
    await user.selectOptions(screen.getByLabelText('Status of order ORDER000'), 'baking');
    await waitFor(() => expect(getData('orders/order0001').status).toBe('baking'));
    const [line] = listData('orders/order0001/history');
    expect(line).toMatchObject({ action: 'status', from: 'placed', to: 'baking', by: 'me', byName: 'Test Admin' });
    expect(getData(`orders/order0001/history/${getData('orders/order0001').lastChange}`)).toBeTruthy();
    await user.click(screen.getByTitle('View Details'));
    expect(await screen.findByText('Order Placed → Baking')).toBeVisible();
    expect(screen.getByText(/by Test Admin/)).toBeVisible();
  });

  it('keeps number and source when a custom request becomes an order', async () => {
    const user = userEvent.setup();
    await openPage('/custom-orders', { docs: { 'customOrders/req1': { userId: 'u1', userName: 'Rabia', source: 'ios', orderNumber: 'AB-1020', category: 'Cake', dynamicOptions: {}, status: 'pending_review', quotePrice: 3000, createdAt: new Date() } } });
    await user.selectOptions(screen.getByLabelText('Status of request AB-1020'), 'confirmed');
    await user.selectOptions(screen.getByLabelText(/Fulfillment/i), 'pickup');
    fireEvent.change(document.querySelector('input[type="date"]'), { target: { value: '2099-01-01' } });
    await user.click(screen.getByRole('button', { name: /Confirm|Create/i }));
    await waitFor(() => expect(listData('orders')).toHaveLength(1));
    expect(listData('orders')[0]).toMatchObject({ source: 'ios', orderNumber: 'AB-1020', customOrderId: 'req1' });
    expect(getData('customOrders/req1').status).toBe('confirmed');
  });
});

describe('report by source', () => {
  const at = (day, hour = 12) => new Date(2026, 5, day, hour);
  const orders = [
    { source: 'website', status: 'delivered', totalAmount: 1000, createdAt: at(15, 0) },
    { source: 'website', status: 'placed', totalAmount: 500, createdAt: at(15, 23) },
    { source: 'website', status: 'cancelled', totalAmount: 9000, createdAt: at(15) },
    { source: 'admin', channel: 'phone', status: 'delivered', totalAmount: '700', createdAt: at(10) },
    { status: 'delivered', totalAmount: 100, createdAt: at(1) },
    { source: 'android', status: 'placed', totalAmount: 100 },
  ];
  it('counts orders, sales, cancelled orders and the average for a period', () => {
    expect(getSourceReport(orders, '2026-06-15', '2026-06-15')).toEqual({
      total: { key: 'total', orders: 3, sales: 1000, cancelled: 1, average: 750 },
      sources: [{ key: 'website', orders: 3, sales: 1000, cancelled: 1, average: 750 }],
    });
    expect(getSourceReport(orders, '2026-06-01', '2026-06-15').sources.map(({ key, orders: count }) => [key, count])).toEqual([['website', 3], ['phone', 1], ['old', 1]]);
  });

  it('shows the chosen period on the dashboard', async () => {
    const user = userEvent.setup();
    await openPage('/', { docs: { 'orders/a': order({ source: 'website', createdAt: new Date() }), 'orders/b': order({ source: 'android', createdAt: new Date(Date.now() - 20 * 86400000) }) } });
    expect(screen.getByTestId('source-website')).toHaveTextContent('1 order');
    expect(screen.queryByTestId('source-android')).toBeNull();
    await user.selectOptions(screen.getByLabelText('Period'), '30');
    expect(screen.getByTestId('source-android')).toBeVisible();
    await user.selectOptions(screen.getByLabelText('Period'), 'custom');
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2020-01-01' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2020-01-02' } });
    expect(screen.getByText('No orders in this period.')).toBeVisible();
  });
});

describe('export and slips', () => {
  const nasty = order({ id: 'x', orderNumber: 'AB-1030', source: 'website', userName: '=HYPERLINK("http://bad")', deliveryCity: 'Lahore, "Old"', totalAmount: 2150, bakeryNotes: 'No nuts',
    products: [{ productName: '<img src=x onerror=alert(1)>', quantity: 1, customization: { size: '2lb', message: 'Happy "Day"', designImageUrl: 'javascript:alert(1)' } }] });

  it('writes the source, and no formulas for Excel', () => {
    const [head, line] = ordersToCsv([nasty]).split('\r\n');
    expect(head.split(',').slice(0, 2)).toEqual(['Order', 'Source']);
    expect(line.startsWith('AB-1030,Website,')).toBe(true);
    expect(line).toContain(`"'=HYPERLINK(""http://bad"")"`);
    expect(line).toContain('"House 1, Lahore, ""Old"""');
  });

  it('lets only the owner export the phone numbers of customers', async () => {
    const view = await openPage('/orders', { role: 'staff', docs: FROM_EVERYWHERE });
    expect(screen.queryByText('Export CSV')).toBeNull();
    view.unmount();
    URL.createObjectURL = vi.fn(() => 'blob:csv');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await openPage('/orders', { role: 'owner' });
    fireEvent.click(screen.getByText('Export CSV'));
    expect(click).toHaveBeenCalled();
    expect(URL.createObjectURL.mock.calls[0][0].size).toBeGreaterThan(500);
    click.mockRestore();
  });

  it('prints what each person needs, and nothing a customer typed as code', () => {
    const kitchen = buildSlip(nasty, 'kitchen');
    const delivery = buildSlip(nasty, 'delivery');
    for (const slip of [kitchen, delivery]) {
      expect(slip).toContain('AB-1030');
      expect(slip).toContain('Website');
      expect(slip).not.toContain('<img src=x');
      expect(slip).not.toContain('javascript:');
    }
    expect(kitchen).toContain('Happy &quot;Day&quot;');
    expect(kitchen).toContain('No nuts');
    expect(kitchen).not.toContain('03001234567');
    expect(kitchen).not.toContain('PKR');
    expect(delivery).toContain('03001234567');
    expect(delivery).toContain('To collect: PKR 2,150');
    expect(delivery).not.toContain('No nuts');
  });
});
