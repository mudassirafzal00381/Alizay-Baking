// Stage 6: refunds, late and part payments. The real functions on the in-memory Firestore.
import { beforeEach, describe, expect, it } from 'vitest';
import ordersModule from '../../functions/orders.js';
import paymentsModule from '../../functions/payments.js';
import { dailyTotals, moneyOf, paymentState } from '../../src/utils/payment.js';
import { paymentsToCsv } from '../../src/utils/csv.js';
import { PAYMENT_WAYS } from '../../src/utils/paymentWays.js';
import { adminDb, FieldValue, HttpsError } from '../fakes/functions.js';
import { getData, listData, resetFake, seed } from '../fakes/store.js';

const api = paymentsModule.createPaymentApi({ db: adminDb, FieldValue, HttpsError });
const as = (uid) => ({ auth: { uid, token: {} } });
let count = 0;
const line = (extra) => ({ key: `payment-key-${1000000 + (count += 1)}`, orderId: 'o1', amount: 2500, method: 'bank', reference: `TX${1000 + count}`, ...extra });
const pay = (extra, who = 'staff') => api.confirmPayment(line(extra), as(who));
const refund = (extra, who = 'owner') => api.refundPayment(line({ reason: 'Customer cancelled in time', ...extra }), as(who));
const setStatus = (status) => seed({ 'orders/o1': { ...getData('orders/o1'), status } });
const order = () => getData('orders/o1');

beforeEach(() => {
  resetFake();
  seed({
    'users/sara': { name: 'Sara' }, 'users/staff': { name: 'Sam', role: 'staff' }, 'users/owner': { name: 'Olivia', role: 'owner' },
    'orders/o1': { orderNumber: 'AB-1001', userId: 'sara', totalAmount: 5000, advancePaid: 0, advanceRequired: 2500, status: 'placed' },
  });
});

describe('giving money back', () => {
  it('after a cancelled order: the owner writes it down, and the customer is told', async () => {
    await pay();
    setStatus('cancelled');
    expect(paymentState(order())).toBe('refund_due');
    await refund({ reference: 'BACK 1' });
    expect(order()).toMatchObject({ advancePaid: 0, moneyHeld: 0, refunded: 2500 });
    expect(paymentState(order())).toBe('refunded');
    expect(listData('orders/o1/payments').find(({ type }) => type === 'refund')).toMatchObject({ amount: 2500, reference: 'BACK1', reason: 'Customer cancelled in time', byName: 'Olivia', orderNumber: 'AB-1001' });
    expect(listData('orders/o1/history').map(({ action }) => action)).toEqual(['payment', 'refund']);
    expect(listData('notifications').map(({ userId, body }) => [userId, body])).toEqual([
      ['sara', 'We have received PKR 2,500 for your order #AB-1001. Thank you!'], ['sara', 'We have sent you PKR 2,500 back for your order #AB-1001.']]);
  });
  it('after a delivery a part: the bill stays paid', async () => {
    await pay({ amount: 5000 });
    setStatus('delivered');
    await refund({ amount: 500, reason: 'Wrong flavour' });
    expect(order()).toMatchObject({ advancePaid: 5000, moneyHeld: 4500, refunded: 500 });
    expect(moneyOf(order())).toMatchObject({ left: 0 });
    expect(paymentState(order())).toBe('paid');
  });
  it('an order that is opened again has to be paid again', async () => {
    await pay();
    setStatus('cancelled');
    await refund();
    setStatus('confirmed');
    expect(moneyOf(order())).toMatchObject({ left: 5000, advanceOpen: 2500 });
    await pay({ amount: 5000 });
    expect(paymentState(order())).toBe('paid');
  });
  it.each([['staff', 'permission-denied'], ['sara', 'permission-denied'], ['nobody', 'permission-denied']])('is refused for %s', async (who, code) => {
    await pay();
    setStatus('cancelled');
    await expect(refund({}, who)).rejects.toMatchObject({ code });
    expect(order()).toMatchObject({ moneyHeld: 2500 });
  });
  it('never gives back more than the bakery has, also with two clicks or two owners at once', async () => {
    await pay();
    setStatus('cancelled');
    await expect(refund({ amount: 2501 })).rejects.toThrow('Only PKR 2,500');
    const same = { key: 'the-same-key-for-both', reference: 'SAME1', amount: 1500 };
    await Promise.all([refund(same), refund(same)]);
    expect(order().refunded).toBe(1500);
    const both = await Promise.allSettled([refund({ amount: 1000 }), refund({ amount: 1000 })]);
    expect(both.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
    expect(order()).toMatchObject({ moneyHeld: 0, refunded: 2500 });
    // Delivered, a part given back, then cancelled after all: only the rest is left
    seed({ 'orders/o1': { status: 'cancelled', totalAmount: 5000, advancePaid: 5000, moneyHeld: 4500, refunded: 500 } });
    await expect(refund({ amount: 5000 })).rejects.toThrow('Only PKR 4,500');
    await refund({ amount: 4500 });
    expect(order()).toMatchObject({ advancePaid: 0, moneyHeld: 0, refunded: 5000 });
  });
  it.each([[{ reason: '' }], [{ reason: undefined }], [{ reason: 'x'.repeat(201) }], [{ amount: -100 }], [{ method: 'bank', reference: '' }], [{ refunded: 1 }]])('refuses %j', async (extra) => {
    await pay();
    setStatus('cancelled');
    await expect(refund(extra)).rejects.toThrow();
    expect(order().refunded).toBeUndefined();
  });
  it('wants a cancelled or delivered order, so that the bill at the door is always clear', async () => {
    await pay();
    await expect(refund()).rejects.toThrow('cancel the order first');
  });
  it('can be corrected, in the right order', async () => {
    await pay();
    setStatus('cancelled');
    await refund({ amount: 1000 });
    const [paid, back] = listData('orders/o1/payments');
    const remove = (id) => api.cancelPayment({ orderId: 'o1', paymentId: id }, as('owner'));
    await expect(remove(paid.id)).rejects.toThrow('already given back');
    await remove(back.id);
    expect(order()).toMatchObject({ advancePaid: 2500, moneyHeld: 2500, refunded: 0 });
    await remove(paid.id);
    expect(order()).toMatchObject({ advancePaid: 0, moneyHeld: 0 });
  });
});

describe('money that comes late or in parts', () => {
  it('is saved for a cancelled order only on purpose, and then has to be given back', async () => {
    setStatus('cancelled');
    await expect(pay()).rejects.toMatchObject({ details: { reason: 'cancelled' } });
    await pay({ lateIsFine: true });
    expect(paymentState(order())).toBe('refund_due');
  });
  it('shows how far the payment is', async () => {
    const states = [paymentState(order())];
    for (const amount of [1000, 1500, 2500]) { await pay({ amount }); states.push(paymentState(order())); }
    expect(states).toEqual(['advance_needed', 'advance_needed', 'part_paid', 'paid']);
    expect(paymentState({ totalAmount: 800, status: 'placed' })).toBe('not_paid');
    expect(paymentState({ totalAmount: 800, status: 'cancelled' })).toBe('closed');
  });
  it('sends no message for cash at the door, and none to a guest', async () => {
    await pay({ method: 'cash', reference: undefined });
    seed({ 'orders/o1': { ...order(), userId: 'guest' } });
    await pay({});
    expect(listData('notifications')).toEqual([]);
  });
  it('is shown to a guest who follows the order', async () => {
    seed({ 'orders/o1': { ...order(), userPhone: '03001234567', status: 'cancelled', refunded: 2500 } });
    const { trackOrder } = ordersModule.createOrderApi({ db: adminDb, FieldValue, HttpsError });
    expect(await trackOrder({ orderNumber: 'AB-1001', phone: '03001234567' })).toMatchObject({ refunded: 2500 });
  });
});

describe('daily totals', () => {
  const at = (text) => new Date(text);
  const lines = [
    { type: 'payment', amount: 1000, method: 'bank', at: at('2026-12-26T23:59:00') }, { type: 'payment', amount: 500, method: 'cash', at: at('2026-12-27T00:01:00') },
    { amount: 700, method: 'bank', at: at('2026-12-27T12:00:00') }, { type: 'refund', amount: 200, method: 'bank', reason: '=1+1', at: at('2026-12-27T13:00:00') },
    { type: 'payment', amount: 9999, method: 'bank', removedBy: 'x', at: at('2026-12-27T14:00:00') },
  ];
  it('count each day and way, without removed lines', () => {
    expect(dailyTotals(lines)).toEqual([
      { day: '2026-12-27', received: 1200, refunded: 200, methods: { cash: { received: 500, refunded: 0 }, bank: { received: 700, refunded: 200 } } },
      { day: '2026-12-26', received: 1000, refunded: 0, methods: { bank: { received: 1000, refunded: 0 } } },
    ]);
  });
  it('give the same sum in the Excel file, where a refund is a real minus number', () => {
    const rows = paymentsToCsv(lines).split('\r\n').slice(1).map((row) => row.split(','));
    expect(rows.reduce((sum, row) => sum + Number(row[2]), 0)).toBe(2000);
    expect(rows[3][6]).toBe("'=1+1");
  });
  it('know every way the server accepts', () => expect(Object.fromEntries(PAYMENT_WAYS)).toEqual(paymentsModule.METHODS));
});
