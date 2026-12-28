// Looks at the online bakery from outside, like a stranger, after every step of the launch.
//   npm run check:live -- production https://my-bakery.example https://admin.my-bakery.example
// Only reads and asks questions that must be refused. Writes nothing, prints no customer data.
import { pathToFileURL } from 'node:url';
import { chooseProject, FUNCTIONS_REGION, PORTS } from '../../src/firebase/environments.js';

export const PRIVATE = ['orders', 'users', 'chats', 'customOrders', 'securityEvents', 'appProblems', 'inventory', 'watch'];
// Without a login and without an order these functions must say no, and change nothing
export const QUESTIONS = { placeOrder: 'UNAUTHENTICATED', requestCustomOrder: 'UNAUTHENTICATED', confirmPayment: 'INVALID_ARGUMENT', trackOrder: 'INVALID_ARGUMENT', countStep: 'INVALID_ARGUMENT', reportReview: 'INVALID_ARGUMENT', reportProblem: 'INVALID_ARGUMENT' };
export const PAGES = ['/', '/menu', '/contact', '/delivery', '/privacy', '/terms', '/refunds', '/delete-account', '/track', '/sitemap.xml'];

export const checkLive = async ({ database, site, admin, request = fetch }) => {
  const project = chooseProject(database).projectId;
  const [rest, calls] = database === 'local'
    ? [`http://127.0.0.1:${PORTS.firestore}/v1`, `http://127.0.0.1:${PORTS.functions}/${project}/${FUNCTIONS_REGION}`]
    : ['https://firestore.googleapis.com/v1', `https://${FUNCTIONS_REGION}-${project}.cloudfunctions.net`];
  const ask = async (url, options) => { try { return await request(url, { signal: AbortSignal.timeout(30000), ...options }); } catch (error) { return { ok: false, status: `no answer (${error.message})`, headers: new Headers(), text: async () => '', json: async () => ({}) }; } };
  const read = (path) => ask(`${rest}/projects/${project}/databases/(default)/documents/${path}`);
  const results = [];
  const say = (good, text) => results.push([good, text]);

  // 1. Rules. An answer is thrown away unread: it could be somebody's order.
  await Promise.all(PRIVATE.map(async (name) => {
    const answer = await read(`${name}?pageSize=1`);
    await answer.body?.cancel?.();
    say(answer.status === 403, answer.status === 403 ? `Closed for strangers: ${name}` : answer.ok ? `DANGER: everybody can read "${name}". Publish firestore.rules now.` : `"${name}" could not be tested: ${answer.status}`);
  }));
  const menu = await read('products?pageSize=1&mask.fieldPaths=name');
  say(menu.ok && ((await menu.json()).documents || []).length > 0, 'The menu can be read and is not empty');
  const settings = (await (await read('settings/global')).json()).fields || {};
  for (const [field, name] of [['phone', 'phone'], ['whatsapp', 'WhatsApp'], ['address', 'address'], ['openTime', 'opening time'], ['foodLicence', 'food licence']]) {
    if (!Object.values(settings[field] || {})[0]) say(null, `Settings: ${name} is empty`);
  }

  // 2. Server functions
  await Promise.all(Object.entries(QUESTIONS).map(async ([name, wanted]) => {
    const answer = await ask(`${calls}/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"data":{}}' });
    const status = (await answer.json().catch(() => ({}))).error?.status;
    // With App Check switched on, a stranger is already stopped before the question is read
    const good = status === wanted || status === 'UNAUTHENTICATED';
    say(good, good ? `Function works: ${name}` : `Function "${name}" is not right: ${status || answer.status}`);
  }));

  // 3. Website and admin panel
  const inspect = async (name, base, path) => {
    const answer = await ask(new URL(path, base).href);
    const text = await answer.text();
    say(answer.ok, answer.ok ? `${name} opens: ${path}` : `${name} does not open ${path}: ${answer.status}`);
    if (database === 'production' && /Test database|name="shop-database" content="(?!production")/.test(text)) say(false, `${name} uses the TEST database`);
    if (path === '/' && answer.ok) {
      const missing = ['content-security-policy', 'x-content-type-options', 'strict-transport-security'].filter((header) => !answer.headers.get(header));
      say(missing.length === 0, missing.length ? `${name} has no protection for the browser: ${missing.join(', ')}` : `${name} protects the browser`);
    }
  };
  if (site) await Promise.all(PAGES.map((path) => inspect('Website', site, path)));
  if (admin) await inspect('Admin panel', admin, '/');
  return results;
};

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [database, site, admin] = process.argv.slice(2);
  if (!['local', 'staging', 'production'].includes(database)) { console.log('Use: npm run check:live -- production https://website https://admin-panel'); process.exit(1); }
  const results = await checkLive({ database, site, admin });
  results.forEach(([good, text]) => console.log(`${good === null ? 'LOOK  ' : good ? 'OK    ' : 'WRONG '}${text}`));
  const wrong = results.filter(([good]) => good === false).length;
  console.log(wrong ? `\n${wrong} thing(s) are wrong.` : '\nNothing wrong was found. A real test order is still needed.');
  process.exitCode = wrong ? 1 : 0;
}
