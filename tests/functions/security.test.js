// Stage 5: money, access, floods. The real functions on the in-memory Firestore.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ordersModule from '../../functions/orders.js';
import paymentsModule from '../../functions/payments.js';
import spamModule from '../../functions/spam.js';
import teamModule from '../../functions/team.js';
import { advanceFor as adminAdvance } from '../../src/utils/pricing.js';
import { advanceFor as appAdvance } from '../../customer-app/src/utils/pricing.js';
import totalsModule from '../../functions/orderTotals.js';
import { adminAuth, adminDb, FieldValue, HttpsError } from '../fakes/functions.js';
import { addAccount, callsTo, getData, listData, resetFake, seed, state, Timestamp } from '../fakes/store.js';

let now;
const tools = { db: adminDb, auth: adminAuth, FieldValue, HttpsError, clock: () => new Date(now) };
const orders = ordersModule.createOrderApi(tools);
const payments = paymentsModule.createPaymentApi(tools);
const team = teamModule.createTeamApi(tools);
const as = (uid, token = {}) => ({ auth: { uid, token } });
const SECOND = { firebase: { sign_in_second_factor: 'totp' } };
let counter = 0;
const key = () => `test-key-number-${counter += 1}`;
const order = (extra = {}) => ({
  key: key(), userName: 'Sara', userPhone: '03001234567', fulfillmentType: 'pickup', deliveryDate: '2026-06-18', deliveryTime: '5 PM',
  paymentMethod: 'cod', items: [{ productId: 'cake', quantity: 1, customization: { size: '1lb' } }], expectedTotal: 1000, ...extra,
});
const request = (extra = {}) => ({ key: key(), category: 'Cakes', dynamicOptions: { Flavor: 'Chocolate' }, deliveryDate: '2026-06-18', ...extra });

beforeEach(() => {
  resetFake();
  now = Date.parse('2026-06-15T10:00:00Z');
  seed({
    'users/sara': { name: 'Sara' }, 'users/ali': { name: 'Ali' }, 'users/staff': { name: 'Sam', role: 'staff' }, 'users/owner': { name: 'Olivia', role: 'owner' },
    'users/oldStaff': { name: 'Old', role: 'staff', isBlocked: true },
    'products/cake': { name: 'Cake', category: 'Cakes', price: 1000 },
    'orders/o1': { orderNumber: 'AB-1001', userId: 'sara', totalAmount: 5000, advancePaid: 0, advanceRequired: 2500, status: 'placed' },
    'orders/o2': { orderNumber: 'AB-1002', userId: 'ali', totalAmount: 800, advancePaid: 0, status: 'placed' },
  });
});

describe('design photos', () => {
  const PNG = 'data:image/png;base64,iVBORw0KGgo=';
  const withPhoto = (designImageUrl) => orders.placeOrder(order({ items: [{ productId: 'cake', quantity: 1, customization: { size: '1lb', designImageUrl } }] }), as('sara'));
  it.each([
    'data:image/svg+xml;base64,PHN2Zz48c2NyaXB0PmFsZXJ0KDEpPC9zY3JpcHQ+PC9zdmc+', 'data:text/html;base64,PHNjcmlwdD4=', 'data:image/png,<script>', `${PNG}"><script>`,
    'https://example.test/spy.png', 'javascript:alert(1)',
  ])('refuses %s', async (bad) => {
    await expect(withPhoto(bad)).rejects.toThrow('could not be read');
    await expect(orders.requestCustomOrder(request({ designImageUrl: bad }), as('sara'))).rejects.toThrow('could not be read');
    expect(listData('orders')).toHaveLength(2);
  });
  it('keeps real photos', async () => {
    await withPhoto(PNG);
    expect(listData('orders').some((one) => one.products?.[0].customization.designImageUrl === PNG)).toBe(true);
  });
});

describe('floods of orders', () => {
  it('stops an account after 10 orders a day, and starts again the next day', async () => {
    for (let i = 0; i < 10; i += 1) await orders.placeOrder(order({ userPhone: `0300123456${i}` }), as('sara'));
    await expect(orders.placeOrder(order(), as('sara'))).rejects.toMatchObject({ code: 'resource-exhausted' });
    await orders.placeOrder(order({ userPhone: '03111111111' }), as('ali'));
    now += 25 * 3600000;
    await orders.placeOrder(order(), as('sara'));
  });
  it('stops many accounts that use the same unconfirmed number', async () => {
    for (let i = 0; i < 10; i += 1) { seed({ [`users/bot${i}`]: { name: 'Bot' } }); await orders.placeOrder(order(), as(`bot${i}`)); }
    await expect(orders.placeOrder(order(), as('ali'))).rejects.toMatchObject({ code: 'resource-exhausted' });
    // The real owner of the number has confirmed it with a code
    await orders.placeOrder(order(), as('guest', { phone_number: '+923001234567' }));
  });
  it('does not count a refused order or the same click twice, and never stops the bakery', async () => {
    const same = order();
    for (let i = 0; i < 12; i += 1) await orders.placeOrder(same, as('sara'));
    for (let i = 0; i < 12; i += 1) await expect(orders.placeOrder(order({ expectedTotal: 1 }), as('ali'))).rejects.toMatchObject({ code: 'failed-precondition' });
    await orders.placeOrder(order({ userPhone: '03111111111' }), as('ali'));
    for (let i = 0; i < 12; i += 1) await orders.placeOrder(order({ channel: 'phone', userPhone: '03222222222' }), as('staff'));
  });
  it('stops custom requests after 10 a day', async () => {
    for (let i = 0; i < 10; i += 1) await orders.requestCustomOrder(request(), as('sara'));
    await expect(orders.requestCustomOrder(request(), as('sara'))).rejects.toMatchObject({ code: 'resource-exhausted' });
  });
  it('tells the bakery about a request from the app too', async () => {
    await orders.requestCustomOrder(request(), as('sara'));
    expect(listData('notifications')).toMatchObject([{ userId: 'admin', type: 'custom_order', body: 'Sara has requested a custom order.' }]);
  });
});

describe('advance', () => {
  const settings = (extra) => seed({ 'settings/global': { advancePercent: 50, advanceFrom: 3000, advanceForCustom: true, ...extra } });
  const place = async (extra, who = as('sara')) => { const answer = await orders.placeOrder(order(extra), who); return { answer, saved: getData(`orders/${answer.orderId}`) }; };
  it('is decided by the server from the settings of the owner', async () => {
    expect((await place()).saved.advanceRequired).toBe(0);
    settings();
    expect((await place()).saved.advanceRequired).toBe(0);
    const large = await place({ items: [{ productId: 'cake', quantity: 3, customization: { size: '1lb' } }], expectedTotal: 3000 });
    expect(large.saved.advanceRequired).toBe(1500);
    expect(large.answer.advanceRequired).toBe(1500);
    expect((await place({ items: [{ productId: 'cake', quantity: 1, customization: { size: '1lb', designImageUrl: 'data:image/png;base64,iVBORw0KGgo=' } }] })).saved.advanceRequired).toBe(500);
    await expect(orders.placeOrder(order({ advanceRequired: 0 }), as('sara'))).rejects.toThrow('may not be sent');
  });
  it('is the same on the server, in the app and in the admin panel', () => {
    for (const one of [undefined, {}, { advancePercent: 30, advanceFrom: 2000 }, { advancePercent: '33', advanceForCustom: true }, { advancePercent: 500, advanceFrom: 1 }, { advanceFrom: 5 }]) {
      for (const total of [0, 1999, 2000, 3333]) for (const custom of [true, false]) {
        const expected = totalsModule.advanceFor(one, total, custom);
        expect(appAdvance(one, total, custom)).toBe(expected);
        expect(adminAdvance(one, total, custom)).toBe(expected);
        expect(expected).toBeLessThanOrEqual(total);
      }
    }
  });
  it('knows whether the number was confirmed with a code', async () => {
    expect((await place()).saved.phoneVerified).toBe(false);
    expect((await place({ userPhone: undefined }, as('guest', { phone_number: '+923001234567' }))).saved.phoneVerified).toBe(true);
    expect((await place({ channel: 'phone' }, as('staff'))).saved.phoneVerified).toBeUndefined();
  });
});

describe('confirming money', () => {
  const pay = (extra, who = as('staff')) => payments.confirmPayment({ key: key(), orderId: 'o1', amount: 2500, method: 'raast', reference: 'TX-998 877', ...extra }, who);
  it('saves the amount and who saw the money', async () => {
    expect(await pay()).toEqual({ advancePaid: 2500 });
    expect(getData('orders/o1').advancePaid).toBe(2500);
    expect(listData('orders/o1/payments')).toMatchObject([{ amount: 2500, method: 'raast', reference: 'TX998877', by: 'staff', byName: 'Sam' }]);
    expect(listData('orders/o1/history')).toMatchObject([{ action: 'payment', amount: 2500, byName: 'Sam' }]);
  });
  it.each([['a visitor', {}, 'unauthenticated'], ['a customer', as('sara'), 'permission-denied'], ['blocked staff', as('oldStaff'), 'permission-denied'], ['an account without a profile', as('nobody'), 'permission-denied']])(
    'refuses %s', async (_who, context, code) => { await expect(pay({}, context)).rejects.toMatchObject({ code }); expect(getData('orders/o1').advancePaid).toBe(0); });
  it.each([[{ amount: 0 }], [{ amount: -5 }], [{ amount: 1.5 }], [{ amount: '100' }], [{ amount: 5001 }], [{ method: 'screenshot' }], [{ method: 'constructor' }], [{ reference: '' }], [{ reference: '--' }], [{ orderId: 'o1/x' }], [{ orderId: 'gone' }], [{ key: 'x' }], [{ byName: 'Olivia' }]])(
    'refuses %j', async (extra) => { await expect(pay(extra)).rejects.toThrow(); expect(getData('orders/o1').advancePaid).toBe(0); });
  it('warns when the same transaction ID comes again, also written differently', async () => {
    await pay();
    await expect(pay({ orderId: 'o2', amount: 800, reference: 'tx998877' })).rejects.toMatchObject({ details: { reason: 'used-before', orderNumber: 'AB-1001' } });
    expect(getData('orders/o2').advancePaid).toBe(0);
    await pay({ orderId: 'o2', amount: 800, reference: 'tx998877', usedBeforeIsFine: true });
    expect(listData('orders/o2/payments')[0].alsoUsedFor).toBe('AB-1001');
  });
  it('counts a double click once, and two people at the same time correctly', async () => {
    const same = { key: key(), reference: 'ONE1' };
    await Promise.all([pay(same), pay(same)]);
    expect(getData('orders/o1').advancePaid).toBe(2500);
    const both = await Promise.allSettled([pay({ reference: 'TWO2' }), pay({ reference: 'THREE3' }, as('owner'))]);
    expect(both.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
    expect(getData('orders/o1').advancePaid).toBe(5000);
  });
  it('takes nothing for a cancelled order', async () => {
    seed({ 'orders/o1': { totalAmount: 5000, status: 'cancelled' } });
    await expect(pay()).rejects.toMatchObject({ code: 'failed-precondition' });
  });
  it('only the owner removes a payment, and it stays visible', async () => {
    await pay();
    const [{ id }] = listData('orders/o1/payments');
    await expect(payments.cancelPayment({ orderId: 'o1', paymentId: id }, as('staff'))).rejects.toMatchObject({ code: 'permission-denied' });
    for (let i = 0; i < 2; i += 1) expect(await payments.cancelPayment({ orderId: 'o1', paymentId: id }, as('owner'))).toEqual({ advancePaid: 0 });
    expect(listData('orders/o1/payments')).toMatchObject([{ amount: 2500, removedByName: 'Olivia' }]);
    await pay({ orderId: 'o2', amount: 800 }); // the ID is free again
  });
  it('wants the second step when the owner requires it', async () => {
    seed({ 'security/config': { twoStep: true } });
    await expect(pay()).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(orders.placeOrder(order({ channel: 'phone' }), as('staff'))).rejects.toThrow();
    await pay({}, as('staff', SECOND));
    await orders.placeOrder(order({ channel: 'phone' }), as('staff', SECOND));
  });
});

describe('access of the team', () => {
  const stamp = (ms) => Timestamp.fromMillis(ms);
  it('tells every owner about a new role, once, and who gave it', async () => {
    seed({ 'users/admin2': { name: 'Second', role: 'admin' } });
    for (let i = 0; i < 2; i += 1) await team.watchAccess('e1', 'ali', { name: 'Ali' }, { name: 'Ali', role: 'staff', accessChangedBy: 'owner', accessChangedAt: stamp(5) });
    expect(listData('securityEvents')).toMatchObject([{ type: 'access', from: 'customer', to: 'staff', byName: 'Olivia', text: 'Ali is now Staff. Changed by Olivia.' }]);
    expect(listData('notifications').map(({ userId }) => userId).sort()).toEqual(['admin2', 'owner']);
  });
  it('shows a role that did not come from the admin panel', async () => {
    const old = { accessChangedBy: 'owner', accessChangedAt: stamp(5) };
    await team.watchAccess('e2', 'ali', { name: 'Ali', ...old }, { name: 'Ali', role: 'owner', ...old });
    expect(listData('securityEvents')[0].text).toContain('not changed in the admin panel');
  });
  it('ends the logins of somebody who loses access, and is quiet about other changes', async () => {
    await team.watchAccess('e3', 'staff', { role: 'staff' }, { role: 'staff', isBlocked: true });
    expect(callsTo('revoke', 'staff')).toHaveLength(1);
    expect(await team.watchAccess('e4', 'ali', { name: 'Ali' }, { name: 'Ali K' })).toBe(false);
    expect(listData('securityEvents')).toHaveLength(1);
  });
  it('reports a login on a new device once', async () => {
    const report = (device, who = as('staff')) => team.reportLogin({ device, browser: 'Chrome on Windows<script>' }, who);
    expect(await report('device-number-0001')).toEqual({ known: false });
    expect(await report('device-number-0001')).toEqual({ known: true });
    await report('device-number-0002');
    expect(listData('securityEvents')).toHaveLength(2);
    expect(JSON.stringify(listData('securityEvents'))).not.toContain('<');
    await expect(report('device-number-0003', as('sara'))).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(report('x')).rejects.toMatchObject({ code: 'invalid-argument' });
  });
  it('lets only another owner reset two-step login', async () => {
    addAccount('staff@example.test', 'pass1234', 'staff');
    state().accounts.get('staff@example.test').secondStep = true;
    seed({ 'security/config': { twoStep: true } });
    for (const who of [as('staff', SECOND), as('sara', SECOND), as('owner')]) await expect(team.resetTwoStep({ uid: 'staff' }, who)).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(team.resetTwoStep({ uid: 'owner' }, as('owner', SECOND))).rejects.toMatchObject({ code: 'failed-precondition' });
    await team.resetTwoStep({ uid: 'staff' }, as('owner', SECOND));
    expect(state().accounts.get('staff@example.test').secondStep).toBeUndefined();
    expect(callsTo('revoke', 'staff')).toHaveLength(1);
  });
});

describe('floods of messages', () => {
  it('stops an account for an hour and tells the owner once', async () => {
    const tellOwners = vi.fn();
    const spam = spamModule.createSpamGuard({ ...tools, tellOwners });
    for (let i = 0; i < spamModule.PER_HOUR; i += 1) expect(await spam.countWrite('sara')).toBe(false);
    expect(getData('muted/sara')).toBeUndefined();
    for (let i = 0; i < 3; i += 1) expect(await spam.countWrite('sara')).toBe(true);
    expect(getData('muted/sara').until.toMillis()).toBe(now + 3600000);
    expect(tellOwners).toHaveBeenCalledTimes(1);
    now += 3600001;
    expect(await spam.countWrite('sara')).toBe(false);
    for (const uid of ['admin', 'guest', 'deleted', undefined]) expect(await spam.countWrite(uid)).toBe(false);
  });
});
