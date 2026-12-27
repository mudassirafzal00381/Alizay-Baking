import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getData, listData } from '../fakes/store.js';
import { openPage, type } from './helpers.jsx';

const ORDER = { orderNumber: 'AB-1001', userId: 'u1', userName: 'Sara', userPhone: '03001234567', status: 'placed', totalAmount: 5000, products: [], createdAt: new Date() };
const openOrder = async (order, role = 'owner') => {
  const user = userEvent.setup();
  await openPage('/orders', { role, docs: { 'orders/o1': { ...ORDER, ...order } } });
  await user.click(screen.getAllByTitle(/View/i)[0]);
  return { user, panel: await screen.findByRole('region', { name: 'Payments' }) };
};
afterEach(() => vi.restoreAllMocks());

describe('giving money back in the panel', () => {
  it('the owner writes down a refund with its reason', async () => {
    const { user, panel } = await openOrder({ status: 'cancelled', advancePaid: 2500, moneyHeld: 2500 });
    expect(within(panel).getByText(/PKR 2,500 of the customer is still with you/)).toBeVisible();
    await user.click(within(panel).getByRole('button', { name: 'Give Money Back' }));
    expect(within(panel).getByLabelText(/Amount/)).toHaveValue(2500);
    await user.type(within(panel).getByLabelText('Transaction ID'), 'BACK77');
    await user.type(within(panel).getByLabelText('Reason'), 'Cancelled in time');
    await user.dblClick(within(panel).getByRole('button', { name: 'I Have Sent the Money' }));
    await waitFor(() => expect(getData('orders/o1')).toMatchObject({ moneyHeld: 0, refunded: 2500 }));
    expect(await within(panel).findByText('Refunded')).toBeVisible();
    expect(panel).toHaveTextContent('Received: PKR 2,500 · Given back: PKR 2,500');
    expect(listData('orders/o1/payments')).toHaveLength(1);
  });
  it('staff sees that money is open, but cannot give it back', async () => {
    const { panel } = await openOrder({ status: 'cancelled', advancePaid: 2500, moneyHeld: 2500 }, 'staff');
    expect(within(panel).getByText(/Please tell the owner/)).toBeVisible();
    expect(within(panel).queryByRole('button', { name: 'Give Money Back' })).toBeNull();
  });
  it('saves money that arrived after cancelling', async () => {
    const { user, panel } = await openOrder({ status: 'cancelled' }, 'staff');
    await user.click(within(panel).getByRole('button', { name: 'Money Arrived After Cancelling' }));
    await type(user, within(panel).getByLabelText(/Amount/), '1000');
    await user.type(within(panel).getByLabelText('Transaction ID'), 'LATE1');
    await user.click(within(panel).getByRole('button', { name: 'The Money Has Arrived' }));
    await waitFor(() => expect(getData('orders/o1').moneyHeld).toBe(1000));
  });
});

describe('cash at the door', () => {
  const deliver = async (answer, extra = {}) => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(answer);
    const { user, panel } = await openOrder({ status: 'out_for_delivery', advancePaid: 2000, ...extra }, 'staff');
    await user.selectOptions(screen.getByLabelText('Order Status'), 'delivered');
    await user.click(screen.getByRole('button', { name: /Save/ }));
    await waitFor(() => expect(getData('orders/o1').status).toBe('delivered'));
    return { confirm, panel };
  };
  it('is asked for when the order is delivered, and saved', async () => {
    const { confirm } = await deliver(true);
    await waitFor(() => expect(getData('orders/o1').advancePaid).toBe(5000));
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('PKR 3,000'));
    expect(listData('orders/o1/payments')).toMatchObject([{ amount: 3000, method: 'cash' }]);
  });
  it('stays open when the answer is no', async () => {
    await deliver(false);
    expect(getData('orders/o1').advancePaid).toBe(2000);
  });
  it('is not asked for when everything is paid', async () => {
    const { confirm } = await deliver(true, { advancePaid: 5000 });
    expect(confirm).not.toHaveBeenCalled();
  });
});

it('a payment confirmed in the open window counts at once for the next step', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  const { user, panel } = await openOrder({ advanceRequired: 2500 }, 'staff');
  await user.click(within(panel).getByRole('button', { name: 'Confirm a Payment' }));
  await user.type(within(panel).getByLabelText('Transaction ID'), 'TX1234');
  await user.click(within(panel).getByRole('button', { name: 'The Money Has Arrived' }));
  await waitFor(() => expect(within(panel).queryByText(/Advance still needed/)).toBeNull());
  await user.selectOptions(screen.getByLabelText('Order Status'), 'confirmed');
  await user.click(screen.getByRole('button', { name: /Save/ }));
  await waitFor(() => expect(getData('orders/o1').status).toBe('confirmed'));
  expect(confirm).not.toHaveBeenCalled();
});

it('orders can be filtered by payment, and pickup orders say so', async () => {
  const user = userEvent.setup();
  await openPage('/orders', { docs: { 'orders/o1': { ...ORDER, fulfillmentType: 'pickup' }, 'orders/o2': { ...ORDER, userName: 'Ali', advancePaid: 5000 } } });
  expect(screen.getByText('Cash at Pickup 💵')).toBeVisible();
  await user.selectOptions(screen.getByLabelText('Filter by payment'), 'paid');
  expect(screen.getByText('Ali')).toBeVisible();
  expect(screen.queryByText('Sara')).toBeNull();
});

describe('the payments page', () => {
  const now = new Date();
  const docs = {
    'orders/o1': { ...ORDER, status: 'cancelled', advancePaid: 800, moneyHeld: 800 },
    'orders/o1/payments/p1': { type: 'payment', orderNumber: 'AB-1001', amount: 1000, method: 'raast', reference: 'AAA1', byName: 'Sam', at: now },
    'orders/o1/payments/p2': { type: 'refund', orderNumber: 'AB-1001', amount: 200, method: 'raast', reference: 'BBB2', reason: 'Too much', byName: 'Olivia', at: now },
    'orders/o2/payments/p3': { type: 'payment', orderNumber: 'AB-1002', amount: 5000, method: 'cash', byName: 'Sam', at: new Date(now.getTime() - 30 * 86400000) },
  };
  it('shows daily totals of all orders, and money to give back', async () => {
    await openPage('/payments', { docs });
    const totals = await screen.findByRole('table', { name: 'Daily totals' });
    expect(within(totals).getAllByRole('row')[1]).toHaveTextContent('PKR 1,000PKR 200PKR 800');
    expect(within(screen.getByRole('region', { name: 'Money to give back' })).getByText('PKR 800')).toBeVisible();
    expect(screen.queryByText('#AB-1002')).toBeNull(); // a month ago
  });
  it('is closed for staff', async () => {
    await openPage('/payments', { role: 'staff', docs });
    expect(screen.getByText('Owner access needed')).toBeVisible();
  });
});
