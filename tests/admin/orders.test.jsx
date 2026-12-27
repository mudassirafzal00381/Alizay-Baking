import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { callsTo, failNext, getData, listData, seed } from '../fakes/store.js';
import { getDashboardMetrics } from '../../src/utils/metrics';
import { openPage } from './helpers.jsx';

const order = (extra = {}) => ({
  userId: 'u1', userName: 'Sara', userPhone: 3001234567, status: 'placed', totalAmount: 2150, deliveryFee: 150,
  products: [{ productName: 'Truffle', productCategory: 'Cakes', productPrice: 1000, sizeMultiplier: 2, quantity: 1, customization: { size: '2lb' } }],
  createdAt: new Date(), ...extra,
});

describe('orders', () => {
  it('changes the status and tells the customer once', async () => {
    const user = userEvent.setup();
    await openPage('/orders', { docs: { 'orders/order0001': order() } });
    await user.selectOptions(screen.getByLabelText('Status of order ORDER000'), 'confirmed');
    await waitFor(() => expect(listData('notifications')).toHaveLength(1));
    expect(getData('orders/order0001').status).toBe('confirmed');
    expect(listData('notifications')[0]).toMatchObject({ userId: 'u1', type: 'order', orderId: 'order0001' });
  });

  it('does not bake an order that the customer has just cancelled', async () => {
    const user = userEvent.setup();
    await openPage('/orders', { docs: { 'orders/order0001': order() } });
    await user.click(screen.getByTitle('View Details')); // this window keeps what it showed when it was opened
    seed({ 'orders/order0001': order({ status: 'cancelled' }) });
    await waitFor(() => expect(screen.getByLabelText('Status of order ORDER000')).toHaveValue('cancelled')); // live
    await user.selectOptions(screen.getByLabelText('Order Status'), 'baking');
    await user.click(screen.getByText('Save Details'));
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('now "Cancelled"')));
    expect(getData('orders/order0001').status).toBe('cancelled');
    expect(listData('notifications')).toHaveLength(0);
  });

  it('asks before changing a finished order', async () => {
    const user = userEvent.setup();
    await openPage('/orders', { docs: { 'orders/order0001': order({ status: 'delivered' }) } });
    window.confirm = vi.fn(() => false);
    await user.selectOptions(screen.getByLabelText('Status of order ORDER000'), 'baking');
    expect(window.confirm).toHaveBeenCalled();
    expect(getData('orders/order0001').status).toBe('delivered');
  });

  it('reports a failed update and a failed delete', async () => {
    const user = userEvent.setup();
    await openPage('/orders', { docs: { 'orders/order0001': order() } });
    failNext('update', 'orders/');
    await user.selectOptions(screen.getByLabelText('Status of order ORDER000'), 'baking');
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('Failed to update')));
    failNext('delete', 'orders/');
    await user.click(await screen.findByTitle('Delete Order'));
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Failed to delete the order.'));
  });

  it('approves a same-day order once on a double-click', async () => {
    await openPage('/orders', { docs: { 'orders/order0001': order({ status: 'waiting_for_approval' }) } });
    const button = screen.getByText('Approve ✅');
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(getData('orders/order0001').status).toBe('confirmed'));
    await waitFor(() => expect(listData('notifications')).toHaveLength(1));
    expect(callsTo('update', 'orders/')).toHaveLength(1);
  });

  it('shows line prices, notes and a price warning in the details', async () => {
    const user = userEvent.setup();
    const image = `data:image/png;base64,${btoa('pic')}`;
    URL.createObjectURL = vi.fn(() => 'blob:photo');
    await openPage('/orders', {
      docs: {
        'orders/order0001': order({
          totalMismatch: true, expectedTotal: 9999, bakeryNotes: 'No nuts',
          products: [
            { productName: 'Truffle', productCategory: 'Cakes', productPrice: 1000, sizeMultiplier: 2, quantity: 1, customization: { size: '2lb', designImageUrl: image } },
            { productName: 'Cupcakes', productCategory: 'cup cake', productPrice: 100, quantity: 3, customization: { size: '6 pcs' } },
          ],
        }),
      },
    });
    await user.click(screen.getByTitle('View Details'));
    expect(screen.getByText('PKR 2,000')).toBeVisible();
    expect(screen.getByText('PKR 300')).toBeVisible();
    expect(screen.getByText('No nuts')).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent('9,999');
    await user.click(screen.getByAltText('Custom design')); // browsers refuse data: addresses
    expect(window.open).toHaveBeenCalledWith('blob:photo', '_blank', 'noopener');
  });

  it('filters on status and searches phone numbers saved as a number', async () => {
    const user = userEvent.setup();
    await openPage('/orders', { docs: { 'orders/order0001': order(), 'orders/order0002': order({ userName: 'Omar', status: 'pending', userPhone: '0300' }) } });
    await user.selectOptions(screen.getByLabelText('Filter by status'), 'pending');
    expect(screen.queryByText('Sara')).toBeNull();
    expect(screen.getByText('Omar')).toBeVisible();
    await user.selectOptions(screen.getByLabelText('Filter by status'), 'All Statuses');
    await user.type(screen.getByPlaceholderText(/Search by Order ID/), '3001234567');
    expect(screen.getByText('Sara')).toBeVisible();
    expect(screen.queryByText('Omar')).toBeNull();
  });
});

describe('dashboard', () => {
  const now = new Date(2026, 5, 15, 12);

  it('counts all orders, and only this week in the graph', () => {
    const orders = [
      ...Array.from({ length: 150 }, () => ({ status: 'delivered', totalAmount: 100, createdAt: new Date(2026, 5, 15, 9) })),
      { status: 'delivered', totalAmount: '50', createdAt: new Date(2025, 5, 15) }, // same day, last year
      { status: 'cancelled', totalAmount: 999, createdAt: now },
      { status: 'placed', totalAmount: 999, createdAt: now },
    ];
    const metrics = getDashboardMetrics(orders, [], now);
    expect(metrics).toMatchObject({ revenue: 15050, ordersCount: 153, completedOrdersCount: 151 });
    expect(metrics.trendData).toHaveLength(7);
    expect(metrics.trendData[6]).toEqual({ date: 'Jun 15', revenue: 15000, orders: 152 });
  });

  it('counts customers by role, not by name', () => {
    const users = [{ id: 1, name: 'Ayesha' }, { id: 2, name: 'Boss', role: 'owner' }, { id: 3, name: 'Helper', role: 'staff' }];
    expect(getDashboardMetrics([], users, now).usersCount).toBe(1);
  });

  it('shows an error instead of empty numbers', async () => {
    failNext('listen', 'orders');
    await openPage('/');
    expect(await screen.findByText(/Failed to load the dashboard/)).toBeVisible();
    expect(screen.queryByText(/undefined/)).toBeNull();
  });
});

describe('search', () => {
  it('finds orders, products and users', async () => {
    const docs = { 'orders/order0001': order(), 'products/p1': { name: 'Sara Special', category: 'Cakes', image: 'x.png' }, 'users/u1': { name: 'Sara', phone: 300 } };
    await openPage('/search?q=sara', { docs });
    expect(screen.getByText('Orders (1)')).toBeVisible();
    expect(screen.getByText('Products (1)')).toBeVisible();
    expect(screen.getByText('Users (1)')).toBeVisible();
  });

  it('follows a new search and shows failures', async () => {
    const user = userEvent.setup();
    await openPage('/orders?search=sara', { docs: { 'orders/order0001': order() } });
    await user.type(screen.getByPlaceholderText(/Search Order By Name/), 'nobody{Enter}');
    expect(await screen.findByText('No results found')).toBeVisible();
  });
});

describe('reviews', () => {
  it('approves a review, and reports a failure', async () => {
    const user = userEvent.setup();
    await openPage('/reviews', { docs: { 'reviews/r1': { userName: 'Sara', rating: 5, isApproved: false } } });
    expect(screen.queryByText(/undefined/)).toBeNull();
    failNext('update', 'reviews/');
    await user.click(screen.getByTitle('Approve Review'));
    await waitFor(() => expect(window.alert).toHaveBeenCalled());
    await user.click(screen.getByTitle('Approve Review'));
    await waitFor(() => expect(getData('reviews/r1')).toMatchObject({ status: 'Approved', isApproved: true }));
  });

  it('shows a reported review, which can be kept', async () => {
    const user = userEvent.setup();
    await openPage('/reviews', { docs: { 'reviews/r1': { userName: 'Sara', rating: 5, isApproved: true, status: 'Approved', reports: 2 } } });
    expect(await screen.findByText(/Reported by 2/)).toBeVisible();
    await user.click(screen.getByTitle('Keep this review'));
    await waitFor(() => expect(getData('reviews/r1')).toMatchObject({ status: 'Approved', isApproved: true, reports: 0 }));
  });
});
