// Opens every page of the admin panel and every screen of the customer app in a real
// browser, clicks every button and link, and fails on console errors and warnings,
// crashes, dead links, broken pictures and texts like "undefined".
// Uses the in-memory fake, never the real Firebase project.
//   npm run crawl            everything
//   npm run crawl admin      one part (admin, mobile or website)
//   npm run crawl website    needs Java 25; see tests/e2e/website.js
//   npm run crawl website sizes    only screen sizes, addresses and speed (or: orders)
//   npm run crawl mobile 1/3    the first third of the clicks
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import react from '@vitejs/plugin-react';
import { build, preview } from 'vite';
import { fakeFirebase, mobileAliases, mobileSource, root } from '../config/aliases.js';
import { checkAccess, checkText, clickAt, listClickable, openTab, printProblems, problems, report, runJobs, settle, WORKERS } from './browser.js';

process.env.NODE_ENV = 'development'; // React prints its warnings only in this mode
const onlySizes = process.argv[3] === 'sizes'; // npm run crawl mobile sizes: only the small phone with large text
const [part, parts] = (onlySizes ? '1/1' : process.argv[3] || '1/1').split('/').map(Number);
// Always the same order, so that the parts together cover everything exactly once
const inThisPart = (jobs) => [...jobs].sort((a, b) => (a.place < b.place ? -1 : a.place > b.place ? 1 : a.index - b.index)).filter((_, i) => i % parts === part - 1);
const out = (name) => path.join(root, 'node_modules/.cache/crawl', name);
// The same limits for the browser as on Vercel: a page that breaks them shows up as an error
const { headers: [{ headers: adminHeaders }] } = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
const serve = async (name, config, headers = {}) => {
  const common = { configFile: false, mode: 'development', logLevel: 'error', ...config };
  await build({ ...common, build: { outDir: out(name), emptyOutDir: true, minify: false, reportCompressedSize: false, chunkSizeWarningLimit: 1e6, ...config.build } });
  const server = await preview({ configFile: false, logLevel: 'error', root: config.root, build: { outDir: out(name) }, preview: { port: 0, host: '127.0.0.1', headers } });
  return { url: `http://127.0.0.1:${server.httpServer.address().port}`, close: () => server.close() };
};

const serveAdmin = () => serve('admin', {
  root,
  define: { 'import.meta.env.VITE_DATABASE': '"local"' },
  resolve: { alias: fakeFirebase },
  plugins: [react(), {
    name: 'seed-first',
    transformIndexHtml: { order: 'pre', handler: (html) => html.replace('<script type="module"', '<script type="module" src="/tests/e2e/admin-seed.js"></script>\n    <script type="module"') },
  }],
}, Object.fromEntries(adminHeaders.map(({ key, value }) => [key, value])));

const serveMobile = () => serve('mobile', {
  root: path.join(root, 'tests/e2e/mobile'),
  define: { __DEV__: 'true', global: 'globalThis', 'process.env.NODE_ENV': '"development"', 'process.env.EXPO_OS': '"web"', 'process.env.EXPO_PUBLIC_DATABASE': '"local"', 'process.env.EXPO_PUBLIC_SITE_URL': '"https://bakery.example"' },
  resolve: { alias: mobileAliases, extensions: ['.web.js', '.web.tsx', '.web.ts', '.mjs', '.js', '.tsx', '.ts', '.jsx', '.json'] },
  plugins: [{
    name: 'expose-navigation',
    enforce: 'pre',
    transform(code, id) {
      if (!id.replace(/\\/g, '/').endsWith('/navigation/navigationRef.js')) return null;
      return `${code}\nglobalThis.__nav = navigationRef;\n`;
    },
  }, mobileSource()],
});

const crawlAdmin = async (browser, summary) => {
  const { url, close } = await serveAdmin();
  const app = fs.readFileSync(path.join(root, 'src/App.jsx'), 'utf8');
  const routes = ['/', ...[...app.matchAll(/<Route path="([^"*/]+)"/g)].map((m) => `/${m[1]}`)];
  const paths = [...routes.filter((r) => r !== '/login'), '/search?q=sara', '/messages?chatId=chat_customer', '/orders?search=sara', '/no-such-page'];
  const load = async (tab, address) => {
    await tab.page.goto(url + address);
    await tab.page.waitForFunction(() => document.querySelector('#root')?.childElementCount && !document.querySelector('.animate-spin') && !/^Loading/.test(document.body.innerText.trim()), null, { timeout: 10000 });
    await settle(tab.page);
  };

  const visitors = [['owner', { width: 1366, height: 800 }], ['staff', { width: 1366, height: 800 }], ['customer', { width: 1366, height: 800 }], ['', { width: 1366, height: 800 }], ['owner', { width: 375, height: 750 }]];
  for (const [i, [user, viewport]] of visitors.entries()) {
    // Owner and staff pages are opened in every part, to find what can be clicked
    if (i > 1 && i % parts !== part - 1) continue;
    const who = `admin (${user || 'signed out'}${viewport.width < 500 ? ', phone' : ''})`;
    const tabs = await Promise.all(Array.from({ length: WORKERS }, () => openTab(browser, url, user, viewport)));
    const clicks = [];
    const links = new Set();
    await runJobs(tabs, paths.map((address) => ({ place: `${who} ${address}`, address })), async (tab, { address, place }) => {
      await load(tab, address);
      await tab.check();
      await checkAccess(tab, { colours: false }); // the staff's own screens: names only
      if (viewport.width < 500) {
        const wide = await tab.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (wide > 5) report(place, `WIDER THAN THE PHONE by ${wide}px`);
      }
      (await tab.page.$$eval('a[href]', (all) => all.map((a) => a.getAttribute('href')))).filter((href) => href.startsWith('/')).forEach((href) => links.add(href));
      if (viewport.width > 500 && ['owner', 'staff'].includes(user)) {
        (await listClickable(tab.page, 'main, .main-content, .page-content')).forEach((item) => clicks.push({ ...item, address, place: `${place} → "${item.label}"` }));
      }
      summary.pages += 1;
    });
    if (user === 'owner' || user === 'staff') {
      await runJobs(tabs, [...links].map((address) => ({ place: `${who} link ${address}`, address })), async (tab, { address, place }) => {
        await load(tab, address);
        if (await tab.page.getByText('Page not found').count()) report(place, 'DEAD LINK');
        if (await tab.page.getByText('Owner access needed').count()) report(place, 'LINK TO A PAGE THIS ROLE CANNOT OPEN');
        summary.links += 1;
      });
    }
    // Click everything, then everything inside the window that opened
    const inner = [];
    await runJobs(tabs, inThisPart(clicks), async (tab, job) => {
      await load(tab, job.address);
      await clickAt(tab.page, job);
      await tab.check();
      summary.clicks += 1;
      if (await tab.page.locator('.modal-overlay').count()) {
        (await listClickable(tab.page, '.modal-overlay')).forEach((item) => inner.push({ ...item, first: job, address: job.address, place: `${job.place} → "${item.label}"` }));
      }
    });
    await runJobs(tabs, inner, async (tab, job) => {
      await load(tab, job.address);
      await clickAt(tab.page, job.first);
      await clickAt(tab.page, job);
      await tab.check();
      summary.inside += 1;
      summary.clicks += 1;
    });
    await Promise.all(tabs.map((tab) => tab.page.context().close()));
  }
  await close();
};

const crawlMobile = async (browser, summary) => {
  const { url, close } = await serveMobile();
  const names = (file) => [...fs.readFileSync(path.join(root, 'customer-app/src/navigation', file), 'utf8').matchAll(/name="(\w+)"/g)].map((m) => m[1]);
  const product = { id: 'cake', name: 'Truffle Cake', category: 'Birthday Cakes', price: 1000, discount: 10, stock: 99, image: '' };
  const params = {
    ProductDetail: [{ product }, { product: { id: 'cookie', name: 'Choco Cookie', category: 'Cookies', price: 200, stock: 0 } }],
    ProductList: [{ category: 'Cookies', title: 'Cookies' }, { featuredOnly: true, title: 'Featured' }, { occasion: 'Birthday' }, undefined],
    OrderTrackingScreen: [{ orderId: 'order0001aaaa' }, { orderId: 'order0005aaaa' }, { orderId: 'req0002aaaa', isCustomRequest: true }, { orderId: 'missing' }, undefined],
    OrderConfirmationScreen: [{ orderId: 'order0001aaaa', orderData: { totalAmount: 100, products: [] } }, undefined],
  };
  const screens = [
    ...[...names('AppNavigator.js'), ...names('BottomTabNavigator.js')].filter((name) => name !== 'Splash').flatMap((name) => ['customer', ''].map((user) => ({ user, name }))),
  ].flatMap((screen) => (params[screen.name] || [undefined]).map((p) => ({ ...screen, params: p, place: `mobile ${screen.user || 'visitor'} ${screen.name}${p ? ` ${JSON.stringify(p).slice(0, 50)}` : ''}` })));

  const open = async (tab, { name, params: p }) => {
    await tab.page.goto(url);
    await tab.page.waitForFunction(() => globalThis.__nav?.isReady(), null, { timeout: 10000 });
    await tab.page.evaluate(({ screen, values }) => {
      // a new history, so that the welcome page cannot move on in the middle of a check
      const routes = [{ name: 'MainTabs', ...(/Tab$/.test(screen) ? { params: { screen } } : {}) }];
      if (!/Tab/.test(screen)) routes.push({ name: screen, params: values });
      globalThis.__nav.resetRoot({ index: routes.length - 1, routes });
    }, { screen: name, values: p });
    await tab.page.waitForTimeout(450); // sliding in
  };

  // A small phone, first with normal and then with large letters
  if (part === 1) {
    for (const user of ['customer', '']) {
      const tabs = await Promise.all(Array.from({ length: WORKERS }, () => openTab(browser, url, user, { width: 320, height: 568 })));
      await runJobs(tabs, screens.filter((s) => s.user === user), async (tab, screen) => {
        await open(tab, screen);
        await checkAccess(tab);
        await checkText(tab, 1);
        await checkText(tab, 1.3);
        if (process.env.SHOTS) await tab.page.screenshot({ path: path.join(process.env.SHOTS, `small_${screen.place.replace(/\W+/g, '_').slice(0, 60)}.png`) });
        summary.pages += 1;
      });
      await Promise.all(tabs.map((tab) => tab.page.context().close()));
    }
  }

  for (const user of onlySizes ? [] : ['customer', '']) {
    const tabs = await Promise.all(Array.from({ length: WORKERS }, () => openTab(browser, url, user, { width: 390, height: 800 })));
    const clicks = [];
    await runJobs(tabs, screens.filter((s) => s.user === user), async (tab, screen) => {
      await open(tab, screen);
      const current = await tab.page.evaluate(() => globalThis.__nav.getCurrentRoute().name);
      if (current !== screen.name && screen.name !== 'MainTabs') report(screen.place, `SCREEN DID NOT OPEN (${current})`);
      await tab.check();
      summary.pages += 1;
      for (const item of await listClickable(tab.page)) {
        clicks.push({ ...item, screen, place: `${screen.place} → "${item.label}"` });
      }
    });
    // the same button on another version of a screen is clicked once
    const seen = new Set();
    const unique = inThisPart(clicks.filter((job) => job.screen.params === undefined || job.label === 'DIV' || !clicks.some((other) => other !== job && other.screen.name === job.screen.name && other.label === job.label && other.place < job.place)))
      .filter((job) => { const key = `${job.place}|${job.label === 'DIV' ? job.index : ''}`; return !seen.has(key) && seen.add(key); });
    await runJobs(tabs, unique, async (tab, job) => {
      await open(tab, job.screen);
      await clickAt(tab.page, job);
      await tab.page.waitForTimeout(250);
      await tab.check();
      summary.clicks += 1;
    });
    await Promise.all(tabs.map((tab) => tab.page.context().close()));
  }
  await close();
};

const which = process.argv[2];
if (which && !['admin', 'mobile', 'website'].includes(which)) throw new Error('Use: npm run crawl [admin|mobile|website]');
// The website runs with the real server functions, in the emulators
const crawlWebsite = () => spawnSync(process.execPath, ['tools/firebase/run.js', 'emulators:exec', '--only', 'auth,firestore,functions', '--inspect-functions', '9229',
  '--project', 'demo-alizay-baking', `node tests/e2e/website.js ${['sizes', 'orders'].includes(process.argv[3]) ? process.argv[3] : ''}`.trim()], { cwd: root, stdio: 'inherit' }).status ?? 1;
if (which === 'website') process.exit(crawlWebsite());
const started = Date.now();
const summary = { pages: 0, links: 0, clicks: 0, inside: 0 };
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
try {
  if (which !== 'mobile') await crawlAdmin(browser, summary);
  if (which !== 'admin') await crawlMobile(browser, summary);
} finally {
  await browser.close();
}
printProblems();
console.log(`\nVisited ${summary.pages} pages, checked ${summary.links} links, clicked ${summary.clicks} buttons (${summary.inside} in pop-ups) in ${Math.round((Date.now() - started) / 1000)} s: ${problems.size} problem(s)`);
const websiteFailed = !which && crawlWebsite() !== 0;
process.exit(problems.size || websiteFailed ? 1 : 0);
