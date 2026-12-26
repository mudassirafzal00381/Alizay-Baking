import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { phone, resetPhone } from '../stubs/expo-notifications.js';
import HomeScreen from '../../customer-app/src/screens/home/HomeScreen';
import NotificationSettingsScreen from '../../customer-app/src/screens/auth/account/NotificationSettingsScreen';
import PushPermissionCard from '../../customer-app/src/components/PushPermissionCard';
import { initNotifications, setupNotificationHandler } from '../../customer-app/src/firebase/notificationService';
import { getData, seed } from '../fakes/store.js';
import { navigation } from '../stubs/navigation.js';
import { COOKIE, renderApp, signedIn } from './helpers';

vi.mock('expo-device', () => ({ isDevice: true }));

const settle = (ms = 0) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const press = async (text) => { await act(async () => { fireEvent.click(screen.getByText(text)); }); await settle(); };
beforeEach(resetPhone);

describe('asking for notifications', () => {
  it('asks nothing when the app opens, and saves the phone when it was allowed before', async () => {
    signedIn();
    seed({ 'products/p1': COOKIE });
    const view = renderApp(<HomeScreen />);
    await settle(20);
    expect(phone.asked).toBe(0);
    expect(getData('users/u1').pushToken).toBeUndefined();
    view.unmount();
    phone.status = 'granted';
    renderApp(<HomeScreen />);
    await waitFor(() => expect(getData('users/u1').pushToken).toMatch(/ExponentPushToken/));
    expect(phone.asked).toBe(0);
  });

  it('gives a reason first; "Not now" is remembered and never asks the phone', async () => {
    signedIn();
    const view = renderApp(<PushPermissionCard text="when your order is ready" />);
    await screen.findByText('when your order is ready');
    await press('Not now');
    expect(phone.asked).toBe(0);
    view.unmount();
    renderApp(<PushPermissionCard text="when your order is ready" />);
    await settle(20);
    expect(screen.queryByText('when your order is ready')).toBeNull();
  });

  it('asks the phone after "Yes" and saves the phone', async () => {
    signedIn();
    renderApp(<PushPermissionCard text="reason" />);
    await screen.findByText('reason');
    await press('Yes, tell me');
    expect(phone.asked).toBe(1);
    expect(getData('users/u1').pushToken).toMatch(/ExponentPushToken/);
  });

  it('works when the phone says no', async () => {
    phone.answer = 'denied';
    signedIn();
    renderApp(<PushPermissionCard text="reason" />);
    await screen.findByText('reason');
    await press('Yes, tell me');
    expect(getData('users/u1').pushToken).toBeUndefined();
  });
});

describe('notification settings', () => {
  const toggle = async (label) => { await act(async () => { fireEvent.click(screen.getByLabelText(label)); }); await settle(); };

  it('keeps offers off until the customer switches them on, and off again', async () => {
    signedIn();
    renderApp(<NotificationSettingsScreen />);
    await settle();
    expect(screen.getByLabelText('Offers and news').checked).toBe(false);
    expect(screen.getByLabelText('My orders and chat').checked).toBe(true);
    await toggle('Offers and news');
    expect(getData('users/u1')).toMatchObject({ offersEnabled: true });
    await toggle('Offers and news');
    expect(getData('users/u1')).toMatchObject({ offersEnabled: false });
    await toggle('My orders and chat');
    expect(getData('users/u1')).toMatchObject({ notificationsEnabled: false, offersEnabled: false });
  });

  it('shows the way to the phone settings when notifications are blocked there', async () => {
    Object.assign(phone, { status: 'denied', canAskAgain: false });
    signedIn();
    renderApp(<NotificationSettingsScreen />);
    expect(await screen.findByText(/Your phone does not allow notifications/)).toBeTruthy();
  });
});

describe('a tap on a notification', () => {
  const tap = (id, data) => ({ notification: { request: { identifier: id, content: { data } } } });

  it('opens the order when the tap has started the app, only once', async () => {
    phone.lastTap = tap('n1', { type: 'order', orderId: 'o1' });
    setupNotificationHandler(navigation);
    await settle();
    expect(navigation.navigate).toHaveBeenCalledWith('OrderTrackingScreen', { orderId: 'o1' });
    phone.tapListeners[0](tap('n1', { type: 'order', orderId: 'o1' }));
    expect(navigation.navigate).toHaveBeenCalledTimes(1);
    phone.tapListeners[0](tap('n2', { type: 'chat' }));
    expect(navigation.navigate).toHaveBeenLastCalledWith('MessageScreen');
  });

  it('shows alerts while the app is open', async () => {
    await initNotifications();
    expect(await phone.handler.handleNotification()).toMatchObject({ shouldShowBanner: true, shouldShowList: true });
  });
});
