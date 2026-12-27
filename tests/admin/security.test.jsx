import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from '../../src/App';
import { addAccount, callsTo, getData, listData, seed, state } from '../fakes/store.js';
import { isIdle, markActive } from '../../src/services/security';
import { customerPhoto, openImage } from '../../src/utils/image';
import { riskSigns } from '../../src/utils/riskSigns';
import { openPage, type } from './helpers.jsx';

const ORDER = { orderNumber: 'AB-1001', userId: 'u1', userName: 'Sara', userPhone: '03001234567', status: 'placed', totalAmount: 5000, products: [], createdAt: new Date() };
const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const EVIL = ['data:text/html;base64,PHNjcmlwdD4=', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:image/png,<script>', `${PNG}"><img src=x onerror=alert(1)>`, 'https://example.test/spy.png', 'javascript:alert(1)', null, { toString: () => PNG }];
afterEach(() => vi.restoreAllMocks());

describe('pictures from customers', () => {
  it('opens and shows only real photos', () => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    for (const bad of EVIL) { openImage(bad); expect(customerPhoto(bad)).toBeNull(); }
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    openImage(PNG);
    expect(URL.createObjectURL.mock.calls[0][0].type).toBe('image/png');
    expect(customerPhoto(PNG)).toBe(PNG);
  });

  it('never loads a false picture from the chat, and shows script code as plain text', async () => {
    const text = '<img src=x onerror="window.hacked=1">';
    await openPage('/messages?chatId=chat_u1', { docs: {
      'chats/chat_u1': { userId: 'u1', userName: text, lastMessage: text, lastMessageAt: new Date() },
      'chats/chat_u1/messages/m1': { senderId: 'u1', text, messageType: 'text', timestamp: new Date() },
      'chats/chat_u1/messages/m2': { senderId: 'u1', text: 'Look', messageType: 'image', imageUrl: 'https://example.test/spy.png', timestamp: new Date() },
      'chats/chat_u1/messages/m3': { senderId: 'u1', text: 'Look 2', messageType: 'image', imageUrl: EVIL[1], timestamp: new Date() },
    } });
    expect((await screen.findAllByText(text)).length).toBeGreaterThan(0);
    expect([...document.images].map((img) => img.getAttribute('src')).filter((src) => /example\.test|svg|^x$/.test(src || ''))).toEqual([]);
    expect(window.hacked).toBeUndefined();
  });
});

describe('two-step login', () => {
  const start = async (path, account = {}) => {
    addAccount('me@example.test', 'pass1234', 'me');
    Object.assign(state().accounts.get('me@example.test'), account);
    seed({ 'users/me': { name: 'Test Admin', role: 'owner' } });
    window.history.pushState(null, '', path);
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><App /></QueryClientProvider>);
    const user = userEvent.setup();
    await type(user, await screen.findByPlaceholderText('Email address'), 'me@example.test');
    await user.type(screen.getByPlaceholderText('Password'), 'pass1234{Enter}');
    return user;
  };

  it('needs the code after the right password', async () => {
    const user = await start('/', { secondStep: true });
    const field = await screen.findByPlaceholderText('6-digit code');
    expect(state().currentUser).toBeNull();
    await user.type(field, '999999{Enter}');
    expect(await screen.findByText(/This code is not right/)).toBeVisible();
    expect(state().currentUser).toBeNull();
    await user.type(screen.getByPlaceholderText('6-digit code'), '123456{Enter}');
    expect(await screen.findByText('Dashboard Overview')).toBeVisible();
  });

  it('leads the team through the set-up when the owner requires it, before any page opens', async () => {
    seed({ 'security/config': { twoStep: true, signOutAfter: 720 }, 'orders/o1': ORDER });
    const user = await start('/orders');
    expect(await screen.findByText('Two-step login needed')).toBeVisible();
    expect(screen.queryByText('Sara')).toBeNull();
    await user.click(await screen.findByRole('button', { name: 'Set Up Two-Step Login' }));
    expect(await screen.findByText('JBSW Y3DP EHPK 3PXP')).toBeVisible();
    await user.type(screen.getByLabelText(/6 digits/), '123456');
    await user.click(screen.getByRole('button', { name: 'Confirm and Sign In Again' }));
    await screen.findByPlaceholderText('Email address'); // signed out: the next login needs the code
    expect(state().accounts.get('me@example.test').secondStep).toBe(true);
  });

  it('can be required only by an owner who uses it, and can set the sign-out time', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const user = await start('/settings', { secondStep: true });
    await user.type(await screen.findByPlaceholderText('6-digit code'), '123456{Enter}');
    const box = await screen.findByLabelText(/Require two-step login/);
    await user.click(box);
    await waitFor(() => expect(getData('security/config')).toEqual({ twoStep: true, signOutAfter: 720 }));
    await user.selectOptions(screen.getByLabelText(/Sign Out When Nobody/), '30');
    await waitFor(() => expect(getData('security/config').signOutAfter).toBe(30));
  });
  it('cannot be required without the own second step', async () => {
    await openPage('/settings');
    expect(await screen.findByLabelText(/Require two-step login/)).toBeDisabled();
  });

  it('reports a login on this device, and lets the owner see it', async () => {
    await start('/reviews');
    await waitFor(() => expect(listData('securityEvents')).toMatchObject([{ type: 'login', uid: 'me' }]));
    await userEvent.setup().click(screen.getByRole('link', { name: /Settings/ }));
    expect(await screen.findByText(listData('securityEvents')[0].text, { exact: false })).toBeVisible();
  });
});

describe('automatic sign-out', () => {
  it('counts the time without a click, also when the computer was off', () => {
    localStorage.removeItem('admin-last-active');
    expect(isIdle(30)).toBe(false);
    markActive(1000);
    expect(isIdle(30, 1000 + 29 * 60000)).toBe(false);
    expect(isIdle(30, 1000 + 31 * 60000)).toBe(true);
  });
  it('signs out before any data is shown', async () => {
    markActive(Date.now() - 13 * 3600000);
    await openPage('/orders', { docs: { 'orders/o1': ORDER } });
    expect(await screen.findByPlaceholderText('Email address')).toBeVisible();
    expect(state().currentUser).toBeNull();
    localStorage.removeItem('admin-last-active');
  });
});

describe('access', () => {
  it('is signed, so that the owners can be told who gave it', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await openPage('/users', { docs: { 'users/u2': { name: 'Ali', role: 'staff' } } });
    const row = (await screen.findByText('Ali')).closest('tr');
    await user.click(within(row).getByRole('button', { name: /block/i }));
    await waitFor(() => expect(getData('users/u2')).toMatchObject({ isBlocked: true, accessChangedBy: 'me' }));
    expect(getData('users/u2').accessChangedAt).toBeTruthy();
  });
});

describe('payments', () => {
  const openOrder = async (role = 'staff', order = {}, docs = {}) => {
    const user = userEvent.setup();
    await openPage('/orders', { role, docs: { 'orders/o1': { ...ORDER, advanceRequired: 2500, ...order }, ...docs } });
    await user.click(screen.getAllByTitle(/View/i)[0]);
    return { user, panel: await screen.findByRole('region', { name: 'Payments' }) };
  };

  it('are confirmed by staff with the transaction ID, and show who did it', async () => {
    const { user, panel } = await openOrder();
    expect(within(panel).getByText('Advance still needed: PKR 2,500')).toBeVisible();
    await user.click(within(panel).getByRole('button', { name: 'Confirm a Payment' }));
    expect(within(panel).getByText(/A screenshot can be false/)).toBeVisible();
    await user.type(within(panel).getByLabelText('Transaction ID'), 'TX 1234');
    await user.dblClick(within(panel).getByRole('button', { name: 'The Money Has Arrived' }));
    await waitFor(() => expect(getData('orders/o1').advancePaid).toBe(2500));
    expect(listData('orders/o1/payments')).toMatchObject([{ amount: 2500, reference: 'TX1234', by: 'me', byName: 'Test Admin' }]);
    expect(await within(panel).findByText(/confirmed by Test Admin/)).toBeVisible();
    expect(within(panel).queryByRole('button', { name: 'Remove' })).toBeNull(); // only the owner
  });

  it('warn when the transaction ID was used before', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { user, panel } = await openOrder('owner', {}, { 'orders/o2': { ...ORDER, orderNumber: 'AB-1002', userName: 'Ali' } });
    const pay = async (id) => {
      await user.click(within(panel).getByRole('button', { name: 'Confirm a Payment' }));
      await type(user, within(panel).getByLabelText(/Amount/), '100');
      await user.type(within(panel).getByLabelText('Transaction ID'), id);
      await user.click(within(panel).getByRole('button', { name: 'The Money Has Arrived' }));
    };
    await pay('SAME9');
    await waitFor(() => expect(getData('orders/o1').advancePaid).toBe(100));
    await waitFor(() => expect(within(panel).queryByLabelText('Transaction ID')).toBeNull());
    await pay('same-9');
    await waitFor(() => expect(confirm).toHaveBeenCalledWith(expect.stringContaining('AB-1001')));
    expect(getData('orders/o1').advancePaid).toBe(100);
  });

  it('are asked for before baking starts', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const user = userEvent.setup();
    await openPage('/orders', { docs: { 'orders/o1': { ...ORDER, advanceRequired: 2500 } } });
    const select = [...document.querySelectorAll('select')].find((item) => [...item.options].some(({ value }) => value === 'confirmed') && item.value === 'placed');
    await user.selectOptions(select, 'confirmed');
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('PKR 2,500 has not been confirmed'));
    expect(getData('orders/o1').status).toBe('placed');
  });
});

describe('signs of a fake order', () => {
  const past = (extra, id) => ({ id, userId: `p${id}`, userName: 'X', userPhone: '03110000000', status: 'delivered', totalAmount: 1000, ...extra });
  it('are hints, each with its reason', () => {
    const order = { ...ORDER, id: 'new', phoneVerified: false };
    expect(riskSigns(order, [])).toEqual(['First order, and the phone number is not confirmed. Call before baking.']);
    expect(riskSigns({ ...order, phoneVerified: true }, [])).toEqual([]);
    expect(riskSigns({ ...order, phoneCheckedAt: 1 }, [])).toEqual([]);
    expect(riskSigns(order, [past({ userId: 'u1' }, 1)])).toEqual([]);
    expect(riskSigns({ ...order, channel: 'phone' }, [])).toEqual([]);
    const known = { ...order, phoneVerified: true };
    expect(riskSigns({ ...known, totalMismatch: true }, [])[0]).toMatch(/total does not match/);
    expect(riskSigns(known, [past({ userId: 'u1', status: 'cancelled' }, 1), past({ userPhone: '+92 300 1234567', status: 'rejected' }, 2)])[0]).toMatch(/^2 earlier orders/);
    expect(riskSigns(known, [past({ userPhone: '0300-1234567', userName: 'A' }, 1), past({ userPhone: '923001234567', userName: 'B' }, 2)])[0]).toMatch(/3 different names/);
    expect(riskSigns(known, Array.from({ length: 10 }, (_, i) => past({}, i)))[0]).toMatch(/much larger/);
  });
  it('disappear when staff has called the customer', async () => {
    const user = userEvent.setup();
    await openPage('/orders', { role: 'staff', docs: { 'orders/o1': { ...ORDER, phoneVerified: false } } });
    expect(screen.getByText('⚠️ Check')).toBeVisible();
    await user.click(screen.getAllByTitle(/View/i)[0]);
    await user.click(await screen.findByRole('button', { name: 'I have called this number' }));
    await waitFor(() => expect(getData('orders/o1').phoneCheckedBy).toBe('me'));
    await waitFor(() => expect(screen.queryByText('⚠️ Check')).toBeNull());
  });
});

describe('advance settings', () => {
  it('cannot be switched on without accounts, and are saved as numbers', async () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const user = userEvent.setup();
    await openPage('/settings');
    await type(user, await screen.findByLabelText('Advance in Percent'), '50');
    await type(user, screen.getByLabelText('For Orders From (PKR)'), '3000');
    await user.click(screen.getByRole('button', { name: 'Save Settings' }));
    expect(alert).toHaveBeenCalledWith(expect.stringContaining('payment accounts'));
    await user.type(screen.getByLabelText(/Official Payment Accounts/), 'Example Bank');
    await user.click(screen.getByRole('button', { name: 'Save Settings' }));
    await waitFor(() => expect(getData('settings/global')).toMatchObject({ advancePercent: 50, advanceFrom: 3000, advanceForCustom: false, paymentAccounts: 'Example Bank' }));
    expect(callsTo('set', 'settings/global').length).toBeGreaterThan(0);
  });
});
