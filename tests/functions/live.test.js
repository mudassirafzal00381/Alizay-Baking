// The look from outside after every step of the launch (tools/launch/check-live.js)
import { expect, it, vi } from 'vitest';
import { checkLive, QUESTIONS } from '../../tools/launch/check-live.js';

const json = (status, body) => new Response(JSON.stringify(body), { status });
const world = ({ open = '', missing = '', page = '<h1>Alizay</h1>' } = {}) => vi.fn(async (url) => {
  const { hostname, pathname } = new URL(url);
  if (hostname === 'firestore.googleapis.com') {
    const name = pathname.split('/documents/')[1];
    if (name === 'products') return json(200, { documents: [{}] });
    if (name === 'settings/global') return json(200, { fields: { phone: { stringValue: '0300' }, whatsapp: { stringValue: '0300' }, address: { stringValue: 'x' }, openTime: { stringValue: '9' } } });
    return name === open ? json(200, { documents: [{ fields: { userName: { stringValue: 'Sara' } } }] }) : json(403, {});
  }
  if (hostname.endsWith('cloudfunctions.net')) { const name = pathname.slice(1); return name === missing ? new Response('', { status: 404 }) : json(400, { error: { status: QUESTIONS[name] } }); }
  return new Response(page, { headers: { 'content-security-policy': 'x', 'x-content-type-options': 'nosniff', 'strict-transport-security': 'x' } });
});
const run = async (options) => { const request = world(options); return { request, results: await checkLive({ database: 'production', site: 'https://shop.example', admin: 'https://admin.example', request }) }; };
const wrong = ({ results }) => results.filter(([good]) => good === false).map(([, text]) => text).join('\n');

it('is content with a healthy bakery and reminds of empty settings', async () => {
  const done = await run();
  expect(wrong(done)).toBe('');
  expect(done.results.filter(([good]) => good === null).map(([, text]) => text)).toEqual(['Settings: food licence is empty']);
});
it('finds open data without showing it, a missing function and the test database', async () => {
  const open = await run({ open: 'orders' });
  expect(wrong(open)).toMatch(/DANGER: everybody can read "orders"/);
  expect(JSON.stringify(open.results)).not.toContain('Sara');
  expect(wrong(await run({ missing: 'placeOrder' }))).toMatch(/"placeOrder" is not right: 404/);
  expect(wrong(await run({ page: 'Test database (staging)' }))).toMatch(/uses the TEST database/);
  expect(wrong(await run({ page: '<meta name="shop-database" content="staging"/>' }))).toMatch(/uses the TEST database/);
  expect(wrong(await run({ page: '<meta name="shop-database" content="production"/>' }))).toBe('');
});
it('only reads, and sends empty questions', async () => {
  const { request } = await run();
  for (const [, options] of request.mock.calls) expect([undefined, '{"data":{}}']).toContain(options.body);
});
