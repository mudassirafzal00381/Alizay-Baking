// Opens every page of the admin panel and every screen of the customer app in a real
// browser, clicks every button and link, and fails on console errors and warnings,
// crashes, dead links, broken pictures and texts like "undefined".
// Uses the in-memory fake, never the real Firebase project.
//   npm run crawl            both apps
//   npm run crawl admin      one app (admin or mobile)
//   npm run crawl mobile 1/3    the first third of the clicks
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import react from '@vitejs/plugin-react';
import { build, preview } from 'vite';
import { fakeFirebase, mobileAliases, mobileSource, root } from '../config/aliases.js';

process.env.NODE_ENV = 'development'; // React prints its warnings only in this mode
// Every tab needs about 400 MB; without enough memory the browser crashes
const WORKERS = Math.max(1, Math.min(6, os.cpus().length, Math.floor(os.freemem() / 4e8)));
const [part, parts] = (process.argv[3] || '1/1').split('/').map(Number);
// Always the same order, so that the parts together cover everything exactly once
const inThisPart = (jobs) => [...jobs].sort((a, b) => (a.place < b.place ? -1 : a.place > b.place ? 1 : a.index - b.index)).filter((_, i) => i % parts === part - 1);
const out = (name) => path.join(root, 'node_modules/.cache/crawl', name);
const problems = new Map(); // text -> places
const report = (place, text) => {
  if (!problems.has(text)) {
    problems.set(text, new Set());
    console.log(`found: ${text.slice(0, 160)} (${place})`); // at once, so that a stopped run still tells something
  }
  problems.get(text).add(place);
};

const serve = async (name, config) => {
  const common = { configFile: false, mode: 'development', logLevel: 'error', ...config };
  await build({ ...common, build: { outDir: out(name), emptyOutDir: true, minify: false, reportCompressedSize: false, chunkSizeWarningLimit: 1e6, ...config.build } });
  const server = await preview({ configFile: false, logLevel: 'error', root: config.root, build: { outDir: out(name) }, preview: { port: 0, host: '127.0.0.1' } });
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
});

const serveMobile = () => serve('mobile', {
  root: path.join(root, 'tests/e2e/mobile'),
  define: { __DEV__: 'true', global: 'globalThis', 'process.env.NODE_ENV': '"development"', 'process.env.EXPO_OS': '"web"', 'process.env.EXPO_PUBLIC_DATABASE': '"local"' },
  resolve: { alias: mobileAliases, extensions: ['.web.js', '.web.tsx', '.web.ts', '.mjs', '.js', '.tsx', '.ts', '.jsx', '.json'] },
  plugins: [{
    name: 'expose-navigation',
    enforce: 'pre',
    transform(code, id) {
      if (!id.replace(/\\/g, '/').endsWith('/customer-app/App.js')) return null;
      if (!code.includes('<NavigationContainer>')) throw new Error('App.js has changed: <NavigationContainer> not found');
      return code.replace('<NavigationContainer>', '<NavigationContainer ref={(nav) => { globalThis.__nav = nav; }}>');
    },
  }, mobileSource()],
});

// Messages of the browser version only; phones have these features
const BROWSER_ONLY = [/`useNativeDriver` is not supported/, /Share is not supported in this browser/];
const BAD_TEXT = /\bundefined\b|\bNaN\b|\[object Object\]|Invalid Date|Something went wrong/;

// One browser page that writes down everything that goes wrong
const openTab = async (browser, base, user, viewport) => {
  const context = await browser.newContext({ viewport, timezoneId: 'Asia/Karachi' });
  const page = await context.newPage();
  const tab = { page, place: '' };
  await context.addInitScript((uid) => {
    if (!sessionStorage.getItem('crawl:ready')) {
      sessionStorage.setItem('crawl:ready', '1');
      if (uid) sessionStorage.setItem('crawl:user', uid);
    }
    window.__opened = [];
    window.open = (url) => { window.__opened.push(String(url)); return null; };
  }, user);
  // Pictures and fonts from other websites are replaced; nothing leaves this computer
  await context.route((url) => url.origin !== base, (route) => (
    ['http:', 'https:'].includes(new URL(route.request().url()).protocol)
      ? route.fulfill({ status: 200, contentType: route.request().resourceType() === 'image' ? 'image/svg+xml' : 'text/css', body: route.request().resourceType() === 'image' ? '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>' : '' })
      : route.continue()));
  page.on('dialog', (dialog) => dialog.accept().catch(() => {}));
  page.on('pageerror', (error) => report(tab.place, `CRASH ${error.message}`));
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type()) && !BROWSER_ONLY.some((known) => known.test(message.text()))) report(tab.place, `CONSOLE ${message.type()}: ${message.text().slice(0, 400)}`);
  });
  page.on('response', (response) => { if (response.status() >= 400) report(tab.place, `HTTP ${response.status()} ${response.url()}`); });
  tab.check = async () => {
    const { text, broken } = await page.evaluate(() => ({
      text: document.body.innerText,
      broken: [...document.images].filter((img) => img.complete && !img.naturalWidth && img.getAttribute('src')).map((img) => img.src.slice(0, 80)),
    }));
    const bad = text.split('\n').find((line) => BAD_TEXT.test(line));
    if (bad) report(tab.place, `TEXT "${bad.slice(0, 120)}"`);
    if (!text.trim()) report(tab.place, 'EMPTY PAGE');
    broken.forEach((src) => report(tab.place, `BROKEN PICTURE ${src}`));
  };
  return tab;
};

// Works through a list of jobs with several tabs at the same time
const runJobs = async (tabs, jobs, run) => {
  const queue = [...jobs];
  await Promise.all(tabs.map(async (tab) => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      tab.place = job.place;
      try {
        await run(tab, job);
      } catch (error) {
        report(job.place, `CRAWLER ${error.message.split('\n')[0]}`);
      }
    }
  }));
};

const settle = (page) => page.waitForTimeout(150);
const CLICKABLE = 'button:not([disabled]), a[href], [role="button"], [tabindex="0"]:not(svg)';

const label = (element) => (element.innerText || element.title || element.getAttribute('aria-label') || element.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
// The visible things to click; `labelSource` is the function above as text
const listClickable = (page, scope = '') => page.evaluate(({ selector, scope: area, labelSource }) => {
  const name = new Function(`return (${labelSource})`)();
  const all = [...document.querySelectorAll(selector)];
  return all.map((element, index) => ({ element, index }))
    .filter(({ element }) => (!area || element.closest(area)) && element.checkVisibility() && element.getBoundingClientRect().width > 0)
    .map(({ element, index }) => ({ index, label: name(element) }));
}, { selector: CLICKABLE, scope, labelSource: label.toString() });

const clickAt = async (page, { index, label: wanted }) => {
  // Lists can take a moment to load, and longer on a busy computer
  await page.waitForFunction(({ selector, text, labelSource }) => {
    const name = new Function(`return (${labelSource})`)();
    return [...document.querySelectorAll(selector)].some((element) => name(element) === text);
  }, { selector: CLICKABLE, text: wanted, labelSource: label.toString() }, { timeout: 15000 });
  await page.evaluate(({ selector, i, text, labelSource }) => {
    const name = new Function(`return (${labelSource})`)();
    const all = [...document.querySelectorAll(selector)];
    // something above it may have loaded sooner or later than last time
    const element = all[i] && name(all[i]) === text ? all[i] : all.find((other) => other.checkVisibility() && name(other) === text);
    if (!element) throw new Error('This button is not always there');
    element.scrollIntoView({ block: 'center' });
    element.click();
  }, { selector: CLICKABLE, i: index, text: wanted, labelSource: label.toString() });
  await settle(page);
};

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
    ...[...names('AppNavigator.js'), ...names('BottomTabNavigator.js')].map((name) => ({ user: 'customer', name })),
    ...names('AuthNavigator.js').filter((name) => name !== 'Splash').map((name) => ({ user: '', name })),
  ].flatMap((screen) => (params[screen.name] || [undefined]).map((p) => ({ ...screen, params: p, place: `mobile ${screen.name}${p ? ` ${JSON.stringify(p).slice(0, 50)}` : ''}` })));

  for (const user of ['customer', '']) {
    const tabs = await Promise.all(Array.from({ length: WORKERS }, () => openTab(browser, url, user, { width: 390, height: 800 })));
    const load = async (tab, { name, params: p }) => {
      await tab.page.goto(url);
      await tab.page.waitForFunction(() => globalThis.__nav?.isReady(), null, { timeout: 10000 });
      await tab.page.evaluate(({ screen, values }) => {
        if (/Tab$/.test(screen)) globalThis.__nav.navigate('MainTabs', { screen });
        else globalThis.__nav.navigate(screen, values);
      }, { screen: name, values: p });
      await tab.page.waitForTimeout(450); // sliding in
    };
    const clicks = [];
    await runJobs(tabs, screens.filter((s) => s.user === user), async (tab, screen) => {
      await load(tab, screen);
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
      await load(tab, job.screen);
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
if (which && !['admin', 'mobile'].includes(which)) throw new Error('Use: npm run crawl [admin|mobile]');
const started = Date.now();
const summary = { pages: 0, links: 0, clicks: 0, inside: 0 };
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
try {
  if (which !== 'mobile') await crawlAdmin(browser, summary);
  if (which !== 'admin') await crawlMobile(browser, summary);
} finally {
  await browser.close();
}
for (const [text, places] of problems) console.log(`\n✗ ${text}\n    ${[...places].slice(0, 5).join('\n    ')}${places.size > 5 ? `\n    … and ${places.size - 5} more` : ''}`);
console.log(`\nVisited ${summary.pages} pages, checked ${summary.links} links, clicked ${summary.clicks} buttons (${summary.inside} in pop-ups) in ${Math.round((Date.now() - started) / 1000)} s: ${problems.size} problem(s)`);
process.exit(problems.size ? 1 : 0);
