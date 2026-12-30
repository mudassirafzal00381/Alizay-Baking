import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { callsTo, failNext, getData, listData, seed } from '../fakes/store.js';
import { todayString } from '../../src/utils/format';
import { changeQuantity, checkItem, isLow } from '../../src/utils/inventory';
import { getRecipients } from '../../src/services/broadcast';
import { openPage, type } from './helpers.jsx';

const request = (extra = {}) => ({
  userId: 'u1', userName: 'Sara', userPhone: '0300', status: 'pending_review', category: 'Cakes', quotePrice: 0,
  dynamicOptions: { Flavor: 'Vanilla', 'Pound/Weight': '3 lb' }, createdAt: new Date(), ...extra,
});
const chat = (extra = {}) => ({ userId: 'u1', userName: 'Sara', lastMessage: 'Hi', lastMessageTime: new Date(), adminUnread: 0, ...extra });
const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); return todayString(d); };

const fillConversion = (values = {}) => {
  const form = { 'Final Price (PKR)': '5000', 'Delivery Address': 'House 1', 'Delivery/Pickup Date': tomorrow(), ...values };
  Object.entries(form).forEach(([label, value]) => fireEvent.change(screen.getByLabelText(label), { target: { value } }));
};

describe('custom orders', () => {
  const openForm = async (docs = { 'customOrders/req00001': request() }, ready = true) => {
    await openPage('/custom-orders', { docs });
    fireEvent.click(screen.getByTitle('View Specs & Media'));
    fireEvent.click(screen.getByText(/Convert to Formal Order/));
    if (ready) await waitFor(() => expect(screen.getByText('Confirm & Create Order').closest('button')).toBeEnabled());
  };

  it('creates one order on a double-click, also without a chat', async () => {
    await openForm(undefined, false);
    fillConversion({ 'Notes for the baking team': 'No nuts' });
    const button = screen.getByText('Confirm & Create Order');
    fireEvent.click(button); // too early: the charge is not there yet
    await waitFor(() => expect(button.closest('button')).toBeEnabled());
    expect(listData('orders')).toHaveLength(0);
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Order created successfully!'));
    const orders = listData('orders');
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({ totalAmount: 5300, deliveryFee: 300, bakeryNotes: 'No nuts', customOrderId: 'req00001', status: 'confirmed' });
    // the customer app hides a request that has this field
    expect(getData('customOrders/req00001').convertedOrderId).toBe(orders[0].id);
    expect(getData('chats/chat_u1')).toMatchObject({ userId: 'u1', userUnread: 1 });
  });

  it.each([
    [{ 'Final Price (PKR)': '0' }, 'price'], [{ 'Final Price (PKR)': '-10' }, 'price'],
    [{ 'Delivery/Pickup Date': '2020-01-01' }, 'past'], [{ 'Delivery Address': '  ' }, 'address'],
    [{ 'Delivery Charges (PKR)': '-1' }, 'charge'],
  ])('refuses %j', async (values, message) => {
    await openForm();
    fillConversion(values);
    fireEvent.click(screen.getByText('Confirm & Create Order'));
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith(expect.stringContaining(message)));
    expect(listData('orders')).toHaveLength(0);
  });

  it('still reports success when only the chat message fails', async () => {
    await openForm();
    fillConversion();
    failNext('add', 'messages');
    fireEvent.click(screen.getByText('Confirm & Create Order'));
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Order created successfully!'));
  });

  it('leaves no half order behind when saving fails', async () => {
    await openForm();
    fillConversion();
    failNext('update', 'customOrders');
    fireEvent.click(screen.getByText('Confirm & Create Order'));
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('Failed to convert')));
    expect(listData('orders')).toHaveLength(0);
  });

  it('does not convert a request that a colleague has just converted', async () => {
    await openForm();
    fillConversion();
    seed({ 'customOrders/req00001': request({ convertedOrderId: 'other0001', status: 'confirmed' }) });
    fireEvent.click(screen.getByText('Confirm & Create Order'));
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('already been converted')));
    expect(listData('orders')).toHaveLength(0);
  });

  it('starts with an empty address for the next customer', async () => {
    await openPage('/custom-orders', { docs: { 'customOrders/req00001': request(), 'customOrders/req00002': request({ userName: 'Omar' }) } });
    fireEvent.click(screen.getAllByTitle('View Specs & Media')[0]);
    fireEvent.click(screen.getByText(/Convert to Formal Order/));
    fillConversion();
    fireEvent.click(screen.getByText('Back'));
    fireEvent.click(screen.getByText('Cancel'));
    fireEvent.click(screen.getAllByTitle('View Specs & Media')[1]);
    fireEvent.click(screen.getByText(/Convert to Formal Order/));
    expect(screen.getByLabelText('Delivery Address')).toHaveValue('');
  });

  it('asks for a price when "Confirmed" is chosen, and shows sent quotes', async () => {
    const user = userEvent.setup();
    await openPage('/custom-orders', { docs: { 'customOrders/req00001': request({ status: 'quote_sent', quotePrice: 4000 }) } });
    const select = screen.getByLabelText('Status of request REQ00001');
    expect(select).toHaveValue('quote_sent');
    await user.selectOptions(select, 'confirmed');
    expect(screen.getByLabelText('Final Price (PKR)')).toHaveValue(4000);
    expect(getData('customOrders/req00001').status).toBe('quote_sent');
  });
});

describe('messages', () => {
  it('sends once, and clears the box only after sending', async () => {
    const user = userEvent.setup();
    await openPage('/messages', { docs: { 'chats/chat_u1': chat() } });
    await user.click(screen.getByText('Sara'));
    const box = screen.getByPlaceholderText('Type a message...');
    await user.type(box, 'Hello');
    failNext('add', 'messages');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(window.alert).toHaveBeenCalled());
    expect(box).toHaveValue('Hello');
    fireEvent.keyDown(box, { key: 'Enter' });
    fireEvent.keyDown(box, { key: 'Enter' });
    await waitFor(() => expect(box).toHaveValue(''));
    expect(listData('chats/chat_u1/messages')).toHaveLength(1);
    expect(getData('chats/chat_u1')).toMatchObject({ userName: 'Sara', userUnread: 1, adminTyping: false });
  });

  it('clears the badge for messages that arrive in the open chat', async () => {
    const user = userEvent.setup();
    await openPage('/messages', { docs: { 'chats/chat_u1': chat({ adminUnread: 2 }) } });
    await user.click(screen.getByText('Sara'));
    await waitFor(() => expect(getData('chats/chat_u1').adminUnread).toBe(0));
    act(() => seed({ 'chats/chat_u1': chat({ adminUnread: 1, userTyping: true }) }));
    await waitFor(() => expect(getData('chats/chat_u1').adminUnread).toBe(0));
    expect(screen.getAllByText('typing...')).toHaveLength(2);
  });

  it('does not carry a half-written answer to another customer', async () => {
    const user = userEvent.setup();
    await openPage('/messages', { docs: { 'chats/chat_u1': chat(), 'chats/chat_u2': chat({ userName: 'Omar', userId: 'u2' }) } });
    await user.click(screen.getByText('Sara'));
    await user.type(screen.getByPlaceholderText('Type a message...'), 'Secret');
    await user.click(screen.getByText('Omar'));
    expect(screen.getByPlaceholderText('Type a message...')).toHaveValue('');
  });

  it('can start a chat with a customer who never wrote', async () => {
    const user = userEvent.setup();
    await openPage('/messages?chatId=chat_u9');
    await user.type(screen.getByPlaceholderText('Type a message...'), 'Hello{Enter}');
    await waitFor(() => expect(getData('chats/chat_u9')).toMatchObject({ userId: 'u9', lastMessage: 'Hello' }));
  });

  it.each(['custom_cake', 'custom_order'])('opens a %s request and sends a valid quote once', async (messageType) => {
    await openPage('/messages?chatId=chat_u1', {
      docs: {
        'chats/chat_u1': chat(), 'customOrders/req00001': request(),
        'chats/chat_u1/messages/m1': { senderId: 'u1', text: 'New request', messageType, customCakeId: 'req00001', timestamp: new Date() },
      },
    });
    fireEvent.click(await screen.findByText('View Specs & Quote'));
    const price = await screen.findByPlaceholderText(/Set Price Quote/);
    fireEvent.change(price, { target: { value: '-5' } });
    fireEvent.click(screen.getByText('Send Quote'));
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('valid price')));
    fireEvent.change(price, { target: { value: '4500' } });
    fireEvent.click(await screen.findByText('Send Quote'));
    fireEvent.click(screen.getByText(/Send/, { selector: 'button.btn-primary:not([aria-label])' }));
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Quotation sent successfully!'));
    expect(getData('customOrders/req00001')).toMatchObject({ quotePrice: 4500, status: 'quote_sent' });
    expect(listData('chats/chat_u1/messages')).toHaveLength(2);
  });
});

describe('notifications', () => {
  it('sends one broadcast on a double-click, not blank ones', async () => {
    await openPage('/notifications');
    const send = screen.getByText('Broadcast Notification');
    fireEvent.change(screen.getByLabelText('Notification Title'), { target: { value: '  ' } });
    fireEvent.change(screen.getByLabelText('Message Body'), { target: { value: 'Text' } });
    fireEvent.click(send);
    expect(window.alert).toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Notification Title'), { target: { value: 'Sale' } });
    fireEvent.click(send);
    fireEvent.click(send);
    expect(await screen.findByText('Notification sent to all users!')).toBeVisible();
    expect(listData('notifications')).toHaveLength(1);
    expect(listData('notifications')[0]).toMatchObject({ userId: 'all', title: 'Sale', sent: false });
  });

  it('sends only to the chosen audience', async () => {
    const docs = { 'users/u1': { name: 'Sara' }, 'users/u2': { name: 'Omar' }, 'orders/o1': { userId: 'u1', createdAt: new Date() } };
    await openPage('/notifications', { docs });
    fireEvent.change(screen.getByLabelText('Target Audience'), { target: { value: 'Active in last 30 days' } });
    fireEvent.change(screen.getByLabelText('Notification Title'), { target: { value: 'Sale' } });
    fireEvent.change(screen.getByLabelText('Message Body'), { target: { value: 'Text' } });
    fireEvent.click(screen.getByText('Broadcast Notification'));
    expect(await screen.findByText('Notification sent to 1 customer(s)!')).toBeVisible();
    expect(listData('notifications').map(n => n.userId)).toEqual(['u1']);
  });

  it('chooses the recipients', () => {
    const now = new Date(2026, 5, 15);
    const orders = (userId, n, date) => Array.from({ length: n }, () => ({ userId, createdAt: date }));
    const users = [{ id: 'a' }, { id: 'b' }, { id: 'c', isBlocked: true }, { id: 'd', role: 'owner' }];
    const all = [...orders('a', 6, new Date(2025, 0, 1)), ...orders('b', 5, new Date(2026, 5, 1)), ...orders('c', 9, now), ...orders('d', 9, now)];
    expect(getRecipients('Has orders > 5', users, all, now).map(u => u.id)).toEqual(['a']);
    expect(getRecipients('Active in last 30 days', users, all, now).map(u => u.id)).toEqual(['b']);
  });
});

describe('settings', () => {
  const docs = { 'settings/global': { storeName: 'Shop', phone: '03001234567', extra: 'keep', customPricingTiers: [{ id: 't', name: 'Basic', price: 1000 }] } };
  const save = () => fireEvent.click(screen.getByText('Save Links'));

  it.each([
    ['Store Name', ' '], ['Contact Email', 'nonsense'], ['Phone Number', '12'], ['Instagram Link', 'instagram.com/x'],
    ['Facebook Link', 'javascript:alert(1)'], ['TikTok Link', 'tiktok.com/@x'], ['Option Name', ''], ['Option Price', ''], ['Option Price', '-4'],
  ])('refuses %s "%s"', async (label, value) => {
    await openPage('/settings', { docs });
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
    save();
    expect(window.alert).toHaveBeenCalledTimes(1);
    expect(callsTo('set', 'settings')).toHaveLength(0);
  });

  it('saves changes and keeps values it does not know', async () => {
    await openPage('/settings', { docs });
    fireEvent.change(screen.getByLabelText('Option Price'), { target: { value: '1250' } });
    save();
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Settings saved successfully!'));
    expect(getData('settings/global')).toMatchObject({ extra: 'keep', customPricingTiers: [{ id: 't', name: 'Basic', price: 1250 }] });
  });

  it('saves what the website shows, and only real links to the app', async () => {
    await openPage('/settings', { docs });
    const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    fill('Bakery Address', ' Shop 4, Main Road ');
    fill('Food Licence Number', 'ABC-123');
    fill('Delivery Areas Without Charges (one per line)', 'Area One\nArea Two');
    fill('Google Play Link', 'javascript:alert(1)');
    save();
    expect(window.alert).toHaveBeenCalledWith('The Google Play link must start with https://');
    expect(callsTo('set', 'settings')).toHaveLength(0);
    fill('Google Play Link', '');
    save();
    await waitFor(() => expect(getData('settings/global')).toMatchObject({ address: 'Shop 4, Main Road', foodLicence: 'ABC-123', deliveryAreas: 'Area One\nArea Two' }));
  });

  describe('mobile app', () => {
    const shop = { ...docs['settings/global'], playStoreLink: 'https://play.example/app' };
    const open = async (extra = {}) => {
      await openPage('/settings', { docs: { 'settings/global': shop, ...extra } });
      return screen.findByText('Save App Settings');
    };
    const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

    it('closes the app with a message, after a question', async () => {
      const button = await open();
      fireEvent.click(screen.getByLabelText(/Close the app for a while/));
      type('Message While Closed', ' Back at 5 PM ');
      window.confirm = vi.fn(() => false);
      fireEvent.click(button);
      expect(getData('settings/app')).toBeUndefined();
      window.confirm = vi.fn(() => true);
      fireEvent.click(button);
      await waitFor(() => expect(getData('settings/app')).toMatchObject({ maintenance: true, maintenanceMessage: 'Back at 5 PM' }));
    });

    it('accepts an oldest version only when it can be read and customers can update', async () => {
      const button = await open();
      window.confirm = vi.fn(() => true);
      type('Oldest Android Version', 'two');
      fireEvent.click(button);
      expect(window.alert).toHaveBeenLastCalledWith(expect.stringMatching(/like 1.0.0/));
      type('Oldest Android Version', '1.2.0');
      type('Oldest iPhone Version', '1.2.0');
      fireEvent.click(button);
      expect(window.alert).toHaveBeenLastCalledWith(expect.stringMatching(/save the App Store link first/));
      expect(getData('settings/app')).toBeUndefined();
      type('Oldest iPhone Version', '');
      fireEvent.click(button);
      await waitFor(() => expect(getData('settings/app')).toMatchObject({ minVersionAndroid: '1.2.0', minVersionIos: '', androidLink: 'https://play.example/app' }));
    });

    it('lists problems of the app and removes one', async () => {
      await open({ 'appProblems/p1': { message: 'Broken button', count: 3, platform: 'android', version: '1.0.0', place: 'pay' } });
      expect(screen.getByText(/3 times/)).toBeVisible();
      fireEvent.click(screen.getByLabelText('Remove problem'));
      await waitFor(() => expect(getData('appProblems/p1')).toBeUndefined());
    });
  });

  it('shows no form when loading failed, so nothing is overwritten', async () => {
    failNext('list', 'settings');
    await openPage('/settings', { docs });
    expect(await screen.findByText(/Failed to load settings/)).toBeVisible();
    expect(screen.queryByText('Save Links')).toBeNull();
  });
});

describe('inventory', () => {
  it('compares and changes quantities', () => {
    expect(isLow({ quantity: '500 g', threshold: '2 kg' })).toBe(true);
    expect(isLow({ quantity: '3 kg', threshold: '500 g' })).toBe(false);
    expect(isLow({ quantity: 1, threshold: 5 })).toBe(true);
    expect(changeQuantity('0.3 kg', -1)).toBe('0 kg');
    expect(changeQuantity(4, 1)).toBe('5');
    expect(changeQuantity('1,000 g', 1)).toBe('1001 g');
    expect(changeQuantity('1.1 kg', 1)).toBe('2.1 kg');
    expect(checkItem({ item: 'Flour', quantity: 'some', threshold: '1' }).problem).toContain('number');
  });

  it('works with numbers, and reports a failed save', async () => {
    const user = userEvent.setup();
    await openPage('/inventory', { docs: { 'inventory/i1': { item: 'Eggs', quantity: 3, threshold: 5 } } });
    expect(screen.getByText('Low Stock', { selector: 'span' })).toBeVisible();
    await user.click(screen.getByLabelText('Increase Eggs'));
    await waitFor(() => expect(getData('inventory/i1').quantity).toBe('4'));
    await waitFor(() => expect(screen.getByLabelText('Increase Eggs')).toBeEnabled());
    failNext('update', 'inventory/');
    await user.click(screen.getByLabelText('Increase Eggs'));
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('Failed to save')));
  });

  it('refuses a quantity without a number', async () => {
    const user = userEvent.setup();
    await openPage('/inventory');
    await user.click(screen.getByText('Add Ingredient'));
    await type(user, screen.getByLabelText('Ingredient Name'), 'Flour');
    await type(user, screen.getByLabelText('Current Quantity'), 'some');
    await type(user, screen.getByLabelText('Low Stock Threshold'), '1');
    await user.click(within(document.querySelector('form')).getByText('Add Ingredient'));
    expect(window.alert).toHaveBeenCalled();
    expect(listData('inventory')).toHaveLength(0);
  });
});
