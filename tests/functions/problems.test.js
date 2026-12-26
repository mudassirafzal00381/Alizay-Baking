// Reports about crashes of the app (functions/problems.js)
import { beforeEach, describe, expect, it } from 'vitest';
import problems from '../../functions/problems.js';
import { adminDb, FieldValue, HttpsError } from '../fakes/functions.js';
import { listData, resetFake, seed } from '../fakes/store.js';

let now = new Date('2026-12-26T10:00:00Z');
const api = problems.createProblemApi({ db: adminDb, FieldValue, HttpsError, clock: () => now });
const send = (extra) => api.reportProblem({ message: "undefined is not an object (evaluating 'item.price')", place: ['CartScreen', 'renderItem'], platform: 'android', version: '1.0.0', fatal: true, ...extra });
beforeEach(() => { resetFake(); now = new Date('2026-12-26T10:00:00Z'); });

describe('problem reports', () => {
  it('counts the same problem on many phones in one line', async () => {
    await send();
    await send({ version: '1.0.1' });
    await send({ platform: 'ios' });
    expect(listData('appProblems').map(({ count, platform, version }) => [platform, version, count]).sort()).toEqual([['android', '1.0.1', 2], ['ios', '1.0.0', 1]]);
    expect(listData('appProblems')[0].message).toContain('item.price');
  });

  it.each([
    ['call 0300-1234567 now', '0300'], ['call +92 300 1234567', '1234567'], ['no user sara@example.test', 'sara'], ['bad data:image/png;base64,AAAA', 'AAAA'],
    ['open https://example.test/?q=House', 'House'], ['Unexpected token in "House 7, Model Town"', 'Model Town'],
  ])('removes personal details from "%s"', async (message, secret) => {
    await send({ message });
    expect(JSON.stringify(listData('appProblems'))).not.toContain(secret);
  });

  it('saves nothing that was not asked for', async () => {
    await send({ uid: 'sara', phone: '03001234567', place: ['ok', 'has spaces and 0300', 5, { a: 1 }], version: 'Sara' });
    expect(Object.keys(listData('appProblems')[0]).sort()).toEqual(['count', 'fatal', 'firstSeen', 'id', 'lastSeen', 'message', 'place', 'platform', 'version']);
    expect(listData('appProblems')[0]).toMatchObject({ place: 'ok', version: '' });
  });

  it.each([undefined, null, {}, { message: '' }, { message: 5 }, { message: 'x', platform: 'windows' }])('refuses %j', async (data) => {
    await expect(api.reportProblem(data)).rejects.toThrow('could not be read');
  });

  it('stops saving after 300 on one day and starts again on the next', async () => {
    seed({ 'appProblemLimits/2026-12-26': { count: 300 } });
    await expect(send()).resolves.toEqual({ saved: false });
    now = new Date('2026-12-27T10:00:00Z');
    await expect(send()).resolves.toEqual({ saved: true });
  });
});
