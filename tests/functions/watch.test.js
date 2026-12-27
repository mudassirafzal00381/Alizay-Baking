// The automatic check that tells the owners when something is wrong
import { beforeEach, describe, expect, it, vi } from 'vitest';
import teamModule from '../../functions/team.js';
import watchModule from '../../functions/watch.js';
import { adminAuth, adminDb, FieldValue, HttpsError } from '../fakes/functions.js';
import { getData, listData, resetFake, seed } from '../fakes/store.js';

const NOON = new Date('2027-01-10T07:00:00Z'); // 12:00 in Pakistan
let now; let request; let backups;
const create = (more) => watchModule.createWatch({
  db: adminDb, FieldValue, HttpsError, siteUrl: 'https://bakery.example', request, listBackups: async () => backups(), pause: async () => {}, clock: () => now,
  tellOwners: teamModule.createTeamApi({ db: adminDb, auth: adminAuth, FieldValue, HttpsError }).tellOwners, ...more,
});
const texts = () => listData('notifications').map(({ title, body }) => `${title}: ${body}`);
const later = (minutes) => { now = new Date(now.getTime() + minutes * 60000); };
const ago = (hours) => new Date(now.getTime() - hours * 3600000);
const backupAt = (time, more) => [{ database: 'projects/p/databases/(default)', state: 'READY', snapshotTime: time.toISOString(), ...more }];

beforeEach(() => {
  resetFake();
  now = NOON;
  seed({ 'users/o1': { role: 'owner' }, 'users/o2': { role: 'admin' }, 'users/s': { role: 'staff' }, 'users/c': {} });
  request = vi.fn(async () => ({ ok: true }));
  backups = () => backupAt(ago(3));
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

it('says nothing when all is well, and shows when it looked', async () => {
  const results = await create().lookAfter();
  expect(Object.values(results).map(({ ok }) => ok)).toEqual(Array(8).fill(true));
  expect(texts()).toEqual([]);
  expect(getData('watch/state').at).toBeTruthy();
});

describe('website', () => {
  it('tells every owner once, and says when it works again', async () => {
    request.mockImplementation(async () => { throw new Error('no answer'); });
    await create().lookAfter();
    later(15);
    await create().lookAfter();
    expect(listData('notifications').map(({ userId }) => userId).sort()).toEqual(['o1', 'o2']);
    expect(texts()[0]).toMatch(/website does not open/);
    request.mockImplementation(async () => ({ ok: true }));
    later(15);
    await create().lookAfter();
    expect(texts().filter((text) => /works again/.test(text))).toHaveLength(2);
    // a new failure on the same day is told again
    request.mockImplementation(async () => ({ ok: false }));
    later(15);
    await create().lookAfter();
    expect(texts().filter((text) => /does not open/.test(text))).toHaveLength(4);
  });
  it('is quiet about one lost connection, and before there is a website', async () => {
    request.mockRejectedValueOnce(new Error('lost'));
    await create().lookAfter();
    await create({ siteUrl: '' }).lookAfter();
    expect(texts()).toEqual([]);
  });
  it('also wakes the owner at night, other things wait', async () => {
    now = new Date('2027-01-10T21:00:00Z'); // 02:00
    request.mockResolvedValue({ ok: false });
    backups = () => [];
    await create().lookAfter();
    expect(texts().join()).toMatch(/website/);
    expect(texts().join()).not.toMatch(/backup/);
    now = new Date('2027-01-11T04:05:00Z'); // 09:05
    await create().lookAfter();
    expect(texts().join()).toMatch(/No backup/);
  });
});

describe('orders and payments', () => {
  it('counts faults of the system, not refusals', async () => {
    const watch = create();
    const broken = watch.guard('orders', async () => { throw new Error('database gone'); });
    const refused = watch.guard('orders', async () => { throw new HttpsError('failed-precondition', 'slot full'); });
    await expect(broken()).rejects.toThrow('database gone');
    await expect(broken()).rejects.toThrow('database gone');
    await expect(refused()).rejects.toThrow('slot full');
    expect(await watch.guard('orders', async (data, context) => [data, context])(1, 2)).toEqual([1, 2]);
    await watch.lookAfter();
    expect(texts()[0]).toMatch(/Orders failed 2 times today/);
  });
  it('finds orders that nobody opened, and refunds that are waiting', async () => {
    seed({
      'orders/late': { status: 'placed', createdAt: ago(3) },
      'orders/seen': { status: 'placed', createdAt: ago(3), openedAt: ago(1) },
      'orders/fresh': { status: 'placed', createdAt: ago(1) },
      'orders/old': { status: 'placed', createdAt: ago(900) },
      'orders/owed': { status: 'cancelled', moneyHeld: 500, orderNumber: 'AB-1003', updatedAt: ago(30) },
      'orders/paid': { status: 'cancelled', moneyHeld: 0, orderNumber: 'AB-1004', updatedAt: ago(30) },
      'orders/today': { status: 'cancelled', moneyHeld: 500, orderNumber: 'AB-1005', updatedAt: ago(2) },
    });
    const { waiting, refunds } = await create().lookAfter();
    expect(waiting.text).toMatch(/^1 new order was not opened/);
    expect(refunds.text).toContain('1 cancelled order was not given back yet (AB-1003)');
  });
});

describe('app, traffic and backup', () => {
  it('finds many errors and unusual traffic', async () => {
    seed({ 'appProblemLimits/2027-01-10': { count: 25 }, 'visitCounts/2027-01-10': { total: 9000 }, 'visitCounts/2027-01-09': { total: 300 } });
    const { app, visits } = await create().lookAfter();
    expect(app).toMatchObject({ ok: false, text: expect.stringContaining('25 errors') });
    expect(visits).toMatchObject({ ok: false, text: expect.stringContaining('Billing') });
  });
  it('knows an old, unfinished or foreign backup from a good one', async () => {
    for (const wrong of [backupAt(ago(40)), backupAt(ago(1), { state: 'CREATING' }), backupAt(ago(1), { database: 'projects/p/databases/wapsi-1' }), []]) {
      resetFake();
      backups = () => wrong;
      expect((await create().lookAfter()).backup.ok).toBe(false);
    }
  });
  it('stays calm when Google does not answer once, not when it lasts', async () => {
    await create().lookAfter();
    backups = () => { throw new Error('Google answered 403'); };
    later(120);
    expect((await create().lookAfter()).backup.ok).toBe(true);
    later(30 * 60);
    expect((await create().lookAfter()).backup.ok).toBe(false);
  });
  it('one broken check does not stop the others', async () => {
    const db = { collection: (name) => (name === 'visitCounts' ? { doc: () => { throw new Error('gone'); } } : adminDb.collection(name)) };
    const results = await create({ db }).lookAfter();
    expect(results.visits.ok).toBeNull();
    expect(results.backup.ok).toBe(true);
  });
});
