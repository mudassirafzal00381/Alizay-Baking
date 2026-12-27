import { describe, expect, it } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addAccount, getData, seed, state } from '../fakes/store.js';
import { getRole, OWNER_PATHS } from '../../src/context/access';
import { openPage, type } from './helpers.jsx';

const ORDER = { userId: 'u1', userName: 'Sara', status: 'placed', totalAmount: 500, products: [], createdAt: new Date() };
const STAFF_PATHS = ['/', '/orders', '/custom-orders', '/messages', '/reviews', '/inventory', '/search?q=x'];

describe('roles', () => {
  it('reads the role of an account', () => {
    expect(getRole({ role: 'owner' })).toBe('owner');
    expect(getRole({ role: ' Admin ' })).toBe('owner');
    expect(getRole({ role: 'staff' })).toBe('staff');
    for (const profile of [null, {}, { role: 'customer' }, { role: 'owner', isBlocked: true }]) {
      expect(getRole(profile)).toBeNull();
    }
  });

  it('keeps customers out of the panel', async () => {
    await openPage('/orders', { role: null, docs: { 'orders/order0001': ORDER } });
    expect(screen.getByText('No access')).toBeVisible();
    expect(screen.queryByText('Sara')).toBeNull();
    expect(state().calls.some(c => c.path.startsWith('orders'))).toBe(false);
  });

  it('keeps blocked admins out', async () => {
    await openPage('/', { docs: { 'users/me': { role: 'owner', isBlocked: true } } });
    expect(screen.getByText(/has been blocked/)).toBeVisible();
  });

  it.each(OWNER_PATHS)('staff cannot open %s', async (path) => {
    await openPage(path, { role: 'staff' });
    expect(screen.getByText('Owner access needed')).toBeVisible();
  });

  it.each(STAFF_PATHS)('staff can open %s', async (path) => {
    await openPage(path, { role: 'staff' });
    expect(screen.queryByText('Owner access needed')).toBeNull();
    expect(screen.getAllByRole('heading').length).toBeGreaterThan(0);
  });

  it.each(OWNER_PATHS)('the owner can open %s', async (path) => {
    await openPage(path);
    expect(screen.queryByText('Owner access needed')).toBeNull();
  });

  it('shows staff only the pages they can open', async () => {
    await openPage('/', { role: 'staff' });
    const links = within(screen.getByRole('navigation')).getAllByRole('link').map(a => a.getAttribute('href'));
    expect(links).toEqual(['/', '/inventory', '/orders', '/custom-orders', '/messages', '/reviews']);
    expect(screen.getByText('Staff')).toBeVisible();
    expect(screen.queryByText('App Sliders Gallery')).toBeNull();
  });

  it('hides delete buttons from staff', async () => {
    const docs = { 'orders/order0001': ORDER, 'inventory/i1': { item: 'Flour', quantity: '5 kg', threshold: '1 kg' } };
    const view = await openPage('/orders', { role: 'staff', docs });
    expect(screen.getByText('Sara')).toBeVisible();
    expect(screen.queryByTitle('Delete Order')).toBeNull();
    view.unmount();
    await openPage('/inventory', { role: 'staff' });
    expect(screen.getByText('Flour')).toBeVisible();
    expect(screen.queryByTitle('Delete Item')).toBeNull();
  });

  it('removes access at once when the role is taken away', async () => {
    await openPage('/orders', { role: 'staff' });
    act(() => seed({ 'users/me': { name: 'Test Admin' } }));
    expect(await screen.findByText('No access')).toBeVisible();
  });
});

describe('sign in and layout', () => {
  it('signs in and out', async () => {
    const user = userEvent.setup();
    addAccount('me@example.test', 'pass1234', 'me');
    await openPage('/');
    await user.click(screen.getByTitle('Sign out'));
    await type(user, await screen.findByPlaceholderText('Email address'), 'me@example.test');
    await user.type(screen.getByPlaceholderText(/password/i), 'wrong');
    await user.keyboard('{Enter}');
    expect(await screen.findByText(/Invalid email or password/)).toBeVisible();
    await type(user, screen.getByPlaceholderText(/password/i), 'pass1234');
    await user.keyboard('{Enter}');
    expect(await screen.findByText('Dashboard Overview')).toBeVisible();
  });

  it('shows a message for an unknown address', async () => {
    await openPage('/no-such-page');
    expect(screen.getByText('Page not found')).toBeVisible();
  });

  it('opens the dashboard for somebody who signed in at /login', async () => {
    await openPage('/login');
    expect(await screen.findByText('Dashboard Overview')).toBeVisible();
    expect(window.location.pathname).toBe('/');
  });

  it('opens and closes the menu on phones', async () => {
    const user = userEvent.setup();
    const { container } = await openPage('/');
    const sidebar = container.querySelector('.sidebar');
    await user.click(screen.getByLabelText('Open menu'));
    expect(sidebar).toHaveClass('open');
    await user.click(within(sidebar).getByText('Orders'));
    expect(sidebar).not.toHaveClass('open');
  });
});

describe('users page', () => {
  const docs = { 'users/u1': { name: 'Ayesha', email: 'a@example.test', phone: 3001234567 }, 'users/u2': { name: 'Bilal', email: 'b@example.test' } };

  it('lists every customer and filters by the search in the address', async () => {
    await openPage('/users', { docs });
    expect(screen.getByText('Ayesha')).toBeVisible();
    expect(screen.getByText('Bilal')).toBeVisible();
    expect(screen.queryByText('Add Customer')).toBeNull();
  });

  it('uses the search in the address', async () => {
    await openPage('/users?search=bilal', { docs });
    expect(screen.queryByText('Ayesha')).toBeNull();
    expect(screen.getByText('Bilal')).toBeVisible();
  });

  it('blocks and unblocks, and changes roles', async () => {
    const user = userEvent.setup();
    await openPage('/users?search=bilal', { docs });
    await user.click(screen.getByText('Block'));
    await waitFor(() => expect(getData('users/u2').isBlocked).toBe(true));
    await user.click(await screen.findByText('Unblock'));
    await waitFor(() => expect(getData('users/u2').isBlocked).toBe(false));
    await waitFor(() => expect(screen.getByLabelText('Role of Bilal')).toBeEnabled());
    await user.selectOptions(screen.getByLabelText('Role of Bilal'), 'staff');
    await waitFor(() => expect(getData('users/u2').role).toBe('staff'));
  });

  it('does not let owners lock themselves out', async () => {
    await openPage('/users?search=test', { docs });
    expect(screen.getByLabelText('Role of Test Admin')).toBeDisabled();
    const row = screen.getByLabelText('Role of Test Admin').closest('tr');
    expect(within(row).getByText('Block')).toBeDisabled();
  });
});
