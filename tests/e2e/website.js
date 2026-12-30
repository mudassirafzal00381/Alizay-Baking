// Opens every page of the website on a phone and on a computer, presses every button, and
// orders like a guest and like a customer. Runs inside the emulators (`npm run crawl website`),
// with the real pages and the real server functions, never with the real bakery.
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { chromium } from 'playwright';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, getDocs } from 'firebase/firestore';
import { PORTS, PROJECTS } from '../../src/firebase/environments.js';
import { root } from '../config/aliases.js';
import { ACCOUNTS, fillEmulator } from '../local/data.js';
import { checkAccess, openTab, printProblems, problems, report, runJobs, settle, WORKERS } from './browser.js';

const { projectId } = PROJECTS.local;
const started = Date.now();
const only = process.argv[2]; // "sizes" (screens, addresses, speed) or "orders"; otherwise everything
const website = path.join(root, 'website');
const next = path.join(website, 'node_modules/next/dist/bin/next');
const env = { ...process.env, DATABASE: 'local', NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1' };
const run = (args) => new Promise((resolve, reject) => {
  const child = spawn(process.execPath, [next, ...args], { cwd: website, env, stdio: ['ignore', 'ignore', 'inherit'] });
  child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`next ${args[0]} failed`))));
});
const freePort = () => new Promise((resolve) => { const server = net.createServer().listen(0, () => { const { port } = server.address(); server.close(() => resolve(port)); }); });

const PHONE = { width: 360, height: 740 };
const DESKTOP = { width: 1280, height: 850 };
// The emulator has no robot check; the page then uses the simple one
const known = [/recaptchaConfig/, /status of 501/];
// Below, a wrong password and phone number are tried on purpose
const wrongTries = [/accounts:signInWith/, /\/trackOrder$/, /status of 40[04]/, /auth\/(wrong-password|user-not-found|invalid-verification-code)/];
const summary = { pages: 0, buttons: 0, orders: 0 };

await Promise.all([run(['build']), fillEmulator()]);
const port = await freePort();
const base = `http://localhost:${port}`;
const server = spawn(process.execPath, [next, 'start', '-p', String(port)], { cwd: website, env, stdio: ['ignore', 'ignore', 'inherit'] });
const answers = async () => { try { return (await fetch(`${base}/robots.txt`)).ok; } catch { return false; } };
for (let i = 0; i < 60 && !await answers(); i += 1) await new Promise((resolve) => { setTimeout(resolve, 500); });

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const newTab = async (viewport, expected = []) => {
  const tab = await openTab(browser, base, '', viewport, { allow: Object.values(PORTS).map(String), known: [...known, ...expected] });
  tab.page.setDefaultTimeout(20000);
  tab.page.context().on('page', (page) => { if (page !== tab.page) page.close().catch(() => {}); }); // WhatsApp and the like
  return tab;
};
// Parts far down are drawn late and have no text for a test until then. `asIs`: like a visitor gets it
const open = async (tab, url, asIs) => {
  await tab.page.goto(base + url, { waitUntil: 'load' });
  await tab.page.waitForFunction(() => !document.querySelector('.waiting, #main fieldset:disabled'), null, { timeout: 15000 });
  if (!asIs) await tab.page.addStyleTag({ content: 'main > section { content-visibility: visible !important }' });
  await settle(tab.page);
};

// What a person with a small phone, a keyboard or a screen reader would trip over
const checkPage = async (tab) => {
  await tab.check();
  await checkAccess(tab);
  const found = await tab.page.evaluate(() => {
    const seen = (element) => element.checkVisibility() && element.getBoundingClientRect().width > 0;
    const name = (element) => (element.innerText || element.getAttribute('aria-label') || element.getAttribute('alt') || '').trim();
    const all = (selector) => [...document.querySelectorAll(selector)].filter(seen);
    const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    return [
      ...(wide > 1 ? [`TOO WIDE by ${wide} px`] : []),
      ...(document.querySelectorAll('h1').length !== 1 ? [`${document.querySelectorAll('h1').length} main headings`] : []),
      ...all('img:not([alt])').map((img) => `PICTURE WITHOUT alt ${img.src.slice(0, 80)}`),
      ...all('a, button').filter((element) => !name(element) && !element.querySelector('img[alt]:not([alt=""])')).map((element) => `NO NAME ${element.outerHTML.slice(0, 80)}`),
      ...all('input, select, textarea').filter((element) => !element.labels?.length && !element.getAttribute('aria-label')).map((element) => `NO LABEL ${element.outerHTML.slice(0, 80)}`),
      ...all('button, input:not([type=radio]):not([type=checkbox]):not([type=file]), .check, select, .main, .second').filter((element) => element.getBoundingClientRect().height < 43).map((element) => `SMALL TARGET ${name(element) || element.outerHTML.slice(0, 60)}`),
      ...[...document.querySelectorAll('[id]')].filter((element, i, list) => list.findIndex((other) => other.id === element.id) !== i).map((element) => `ID TWICE ${element.id}`),
    ];
  });
  found.forEach((text) => report(tab.place, text));
};

// 1. Every page that can be reached, in both sizes
const titles = new Map();
if (only === 'orders') for (const url of ['/', '/menu', '/occasion/birthday', '/our-cakes', '/custom-cake', '/faq', '/checkout', '/account', '/track']) await (await fetch(base + url)).text(); // the first answer of a new server is slow
const pages = ['/'];
const queued = new Set(pages);
const visit = async (tab, url) => {
  await open(tab, url);
  await checkPage(tab);
  summary.pages += 1;
  const { links, title } = await tab.page.evaluate(() => ({ title: document.title, links: [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href').split('#')[0]) }));
  return { title, links };
};
const phoneTab = await newTab(PHONE);
for (const url of ['/sitemap.xml', '/robots.txt']) if (!(await fetch(base + url)).ok) report(url, 'NOT FOUND');
const inSitemap = [...(await (await fetch(`${base}/sitemap.xml`)).text()).matchAll(/<loc>https?:\/\/[^/]+(\/[^<]*)?<\/loc>/g)].map(([, url]) => url || '/');
['/account/orders', '/cart', '/checkout', ...inSitemap].forEach((url) => { if (!queued.has(url)) { queued.add(url); pages.push(url); } });
for (let i = 0; i < (only ? 0 : pages.length); i += 1) {
  phoneTab.place = `phone ${pages[i]}`;
  try {
    const { links, title } = await visit(phoneTab, pages[i]);
    links.forEach((url) => { if (url && !queued.has(url)) { queued.add(url); pages.push(url); } });
    const twin = titles.get(title);
    if (twin && inSitemap.includes(pages[i]) && inSitemap.includes(twin)) report(phoneTab.place, `SAME TITLE as ${twin}: ${title}`);
    titles.set(title, pages[i]);
  } catch (error) { report(phoneTab.place, `CRAWLER ${error.message.split('\n')[0]}`); }
}
if (!(await fetch(`${base}/product/gone--nothing`)).status.toString().startsWith('404')) report('/product/gone--nothing', 'A missing product must answer 404');

const tabs = [phoneTab, ...await Promise.all(Array.from({ length: Math.min(3, WORKERS) - 1 }, () => newTab(DESKTOP)))];
const desktop = tabs.length > 1 ? tabs.slice(1) : [await newTab(DESKTOP)];
await runJobs(desktop, (only ? [] : pages).map((url) => ({ place: `desktop ${url}`, url })), (tab, job) => visit(tab, job.url));

// The smallest phone: nothing wider than the screen, and no word of the top menu broken in two
const tiny = await newTab({ width: 320, height: 640 });
for (const url of only === 'orders' ? [] : ['/', '/menu', '/occasion/wedding', '/our-cakes', '/about', '/track', '/product/chocolate-truffle-cake--chocolate', '/custom-cake', '/cart', '/checkout']) {
  tiny.place = `small phone ${url}`;
  await open(tiny, url);
  await checkPage(tiny);
  const broken = await tiny.page.evaluate(() => [...document.querySelectorAll('header.top nav a, .top .cart, .brand, .buy button, .stay button')].filter((link) => {
    const text = document.createRange();
    text.selectNodeContents(link);
    return link.checkVisibility() && text.getBoundingClientRect().height > 1.7 * parseFloat(getComputedStyle(link).lineHeight);
  }).map((link) => link.innerText));
  if (broken.length) report(tiny.place, `BROKEN INTO TWO LINES ${broken.join(', ')}`);
}
await tiny.page.context().close();

// Phones, a tablet and a computer: the head of the page fits, nothing lies over prices or buttons, pictures are small and keep their place
const SIZES = [[360, 740], [390, 844], [768, 1024], [1440, 900]];
const ORDERING = ['/product/chocolate-truffle-cake', '/custom-cake', '/checkout'];
await Promise.all((only === 'orders' ? [] : SIZES).map(async ([width, height]) => {
  const tab = await newTab({ width, height });
  await open(tab, '/');
  await tab.page.evaluate(() => localStorage.setItem('alizay_cart', JSON.stringify([{ lineId: 'a', productId: 'chocolate', name: 'Chocolate Truffle Cake', quantity: 1, customization: { size: '2lb' } }])));
  for (const url of ['/', '/menu', '/category/birthday-cakes', '/occasion/wedding', '/cart', '/contact', '/our-cakes', ...ORDERING]) {
    tab.place = `${width} px ${url}`;
    await open(tab, url);
    await checkPage(tab);
    const found = await tab.page.evaluate(() => {
      const box = (selector) => { const all = [...document.querySelectorAll(selector)].filter((el) => el.checkVisibility()); return all.length ? all[0].getBoundingClientRect() : null; };
      const words = document.createRange();
      words.selectNodeContents(document.querySelector('.brand > span:last-child'));
      const floating = [...document.querySelectorAll('a[href*="wa.me"]')].filter((link) => { for (let up = link; up; up = up.parentElement) if (['fixed', 'sticky'].includes(getComputedStyle(up).position) && !up.matches('.top')) return true; return false; });
      return [
        ...(words.getBoundingClientRect().right > (box('.wide-only') || box('.cart')).left ? ['THE CART LIES OVER THE NAME'] : []),
        ...(box('.cart').right > innerWidth ? ['THE CART IS NOT IN SIGHT'] : []),
        ...floating.map(() => 'WHATSAPP LIES OVER THE PAGE'),
        ...[...document.querySelectorAll('main img')].filter((img) => !img.src.startsWith('data:')).flatMap((img) => [
          ...(img.width && img.getAttribute('height') ? [] : [`NO PLACE KEPT for ${img.alt}`]),
          ...(img.getBoundingClientRect().top > innerHeight * 3 && img.loading !== 'lazy' ? [`NOT LAZY ${img.alt}`] : []),
        ]),
      ];
    });
    found.forEach((text) => report(tab.place, text));
    if (width < 800 && ORDERING.includes(url)) { // the amount and the button stay in sight
      for (const place of ['top', 'middle']) {
        if (place === 'middle') await tab.page.evaluate(() => { const form = document.querySelector('#main form:not([role=search])').getBoundingClientRect(); window.scrollTo({ top: scrollY + form.top + form.height / 2 - innerHeight / 2, behavior: 'instant' }); });
        const button = await tab.page.locator('.end-of-form .main').boundingBox();
        if (!button || button.y < 0 || button.y + button.height > height) report(tab.place, `THE BUTTON IS NOT IN SIGHT at the ${place}`);
      }
    }
  }
  if (width < 1000) { // the menu, also with the keyboard only
    tab.place = `${width} px menu`;
    await open(tab, '/');
    const { page } = tab;
    const shown = () => page.locator('.pages nav').isVisible();
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement.className) !== 'skip') report(tab.place, 'The first Tab is not "Skip to the page"');
    for (let i = 0; i < 6 && await page.evaluate(() => document.activeElement.tagName) !== 'SUMMARY'; i += 1) await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    if (!await shown()) report(tab.place, 'Enter does not open the menu');
    await checkPage(tab);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');
    if (await shown() || await page.evaluate(() => document.activeElement.tagName) !== 'SUMMARY') report(tab.place, 'Escape does not close the menu');
    await page.locator('.pages summary').click();
    await page.locator('.pages nav').getByRole('link', { name: 'Track order' }).click();
    await page.waitForURL(`${base}/track`);
    // Parts further down are drawn late (content-visibility): a link into the page has to arrive all the same
    await open(tab, '/', true);
    await page.getByRole('link', { name: 'Design your own' }).click();
    if (!await page.waitForFunction(() => { const { top } = document.querySelector('#cake h2').getBoundingClientRect(); return top > 0 && top < innerHeight / 2; }, null, { timeout: 6000 }).catch(() => null)) report(tab.place, '"Design your own" does not arrive');
    if (await shown()) report(tab.place, 'The menu stays open on the next page');
  }
  await tab.page.context().close();
}));

// Nothing jumps while the cart or the account is being opened, empty or not
for (const cart of only === 'orders' ? [] : ['[]', JSON.stringify([{ lineId: 'a', productId: 'chocolate', name: 'Chocolate Truffle Cake', quantity: 1, customization: { size: '2lb' } }])]) {
  const tab = await newTab(PHONE);
  await tab.page.addInitScript((lines) => {
    localStorage.setItem('alizay_cart', lines);
    window.jumped = 0;
    new PerformanceObserver((list) => list.getEntries().forEach((entry) => { window.jumped += entry.value; })).observe({ type: 'layout-shift', buffered: true });
  }, cart);
  for (const url of ['/cart', '/checkout', '/account', '/account/orders', '/custom-cake', '/delete-account', '/order-confirmation']) {
    await open(tab, url);
    const jumped = await tab.page.evaluate(() => window.jumped);
    if (jumped > 0.1) report(`${url} with ${cart === '[]' ? 'an empty' : 'a full'} cart`, `THE PAGE JUMPS ${jumped.toFixed(3)}`);
  }
  await tab.page.context().close();
}

// Addresses and what search engines and WhatsApp read
const plain = (url) => fetch(base + url, { redirect: 'manual' });
for (const [from, to] of [['/product/chocolate-truffle-cake--chocolate', '/product/chocolate-truffle-cake'], ['/product/any-old-name--chocolate?utm_source=x', '/product/chocolate-truffle-cake?utm_source=x'], ['/product/gone--nothing', '/product/gone']]) {
  const answer = await plain(from);
  if (answer.status !== 301 || answer.headers.get('location') !== to) report(from, `answers ${answer.status} to ${answer.headers.get('location')}, not 301 to ${to}`);
}
if ((await plain('/product/chocolate')).status !== 404) report('/product/chocolate', 'An id is no address');
const titlesOfMap = [];
for (const url of inSitemap) {
  const page = await (await fetch(base + url)).text();
  const [, name] = /<title>([^<]*)/.exec(page) || [];
  titlesOfMap.push([name || '', url]);
  const has = (pattern, what) => { if (!pattern.test(page)) report(url, `NO ${what}`); };
  if (url.includes('--')) report(url, 'An old address is in the sitemap');
  if (!name || name.length > 75) report(url, `TITLE of ${name?.length} letters: ${name}`);
  has(/<meta name="description" content="[^"]{20,}/, 'DESCRIPTION');
  has(new RegExp(`<link rel="canonical" href="[^"]*${url === '/' ? '' : url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/?"`), 'CANONICAL');
  has(/<meta property="og:image" content="http/, 'PICTURE for a shared link');
  has(/<meta name="twitter:card" content="summary_large_image"/, 'LARGE PICTURE for a shared link');
  for (const [, facts] of page.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/g)) {
    try { if (JSON.parse(facts).aggregateRating && !/class="rating|stars/.test(page)) report(url, 'STARS for Google that the page does not show'); } catch { report(url, 'FACTS for Google cannot be read'); }
  }
}
// Google shows one page for one title
const sameTitle = Object.entries(Object.groupBy(titlesOfMap, ([title]) => title)).filter(([, list]) => list.length > 1);
for (const [title, list] of sameTitle) report(list.map(([, url]) => url).join(' and '), `have the same TITLE ${title}`);
if (!titlesOfMap.every(([title]) => title.includes('Alizay Baking'))) report('titles', 'One is without the name of the bakery');
const [, photo] = /src="(\/_next\/image[^"]+)"/.exec(await (await fetch(`${base}/`)).text()) || [];
const picture = await fetch(`${base}${photo?.replaceAll('&amp;', '&')}`, { headers: { accept: 'image/webp,*/*' } });
if (picture.headers.get('content-type') !== 'image/webp') report('pictures', `are sent as ${picture.headers.get('content-type')}, not as WebP`);

// Before the page can react (a slow phone), nothing may be typed that would then be lost
const slow = await browser.newContext({ javaScriptEnabled: false });
const still = await slow.newPage();
for (const url of ['/product/chocolate-truffle-cake--chocolate', '/custom-cake', '/track', '/checkout', '/account']) {
  await still.goto(base + url);
  const early = await still.locator('#main form:not([role=search]) :is(input, select, textarea, button):enabled').count();
  if (early) report(url, `${early} FIELDS CAN BE USED before the page is ready`);
}
await slow.close();

// 2. Every button and every question that opens. The cart has something in it.
const CART = JSON.stringify([
  { lineId: 'a', productId: 'chocolate', name: 'Chocolate Truffle Cake', quantity: 2, customization: { size: '2lb', message: 'Hi' } },
  { lineId: 'b', productId: 'donut', name: 'Pink Glazed Donut', quantity: 1, customization: {} },
  { lineId: 'c', productId: 'gone', name: 'Not on the menu any more', quantity: 1, customization: {} },
]);
const withCart = async (tab, url) => {
  await tab.page.evaluate((cart) => localStorage.setItem('alizay_cart', cart), CART).catch(() => {});
  await open(tab, url);
};
const BUTTONS = '#main button:not([disabled]), #main summary';
const kinds = new Set();
const clicks = [];
for (const url of only ? [] : pages) {
  const kind = url.replace(/\?.*/, '').replace(/^\/(product|category|occasion)\/.*/, '/$1'); // one product stands for all
  if (kinds.has(kind)) continue;
  kinds.add(kind);
  phoneTab.place = `phone ${url}`;
  await withCart(phoneTab, url);
  await phoneTab.check();
  const count = await phoneTab.page.locator(BUTTONS).count();
  for (let index = 0; index < count; index += 1) clicks.push({ place: `phone ${url} button ${index}`, url, index });
}
await runJobs(tabs, clicks, async (tab, job) => {
  await withCart(tab, job.url);
  const button = tab.page.locator(BUTTONS).nth(job.index);
  // The filters are a closed part on a phone and always open on a computer, without its button
  const there = await button.evaluate((element) => {
    if (element.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true }) && element.getBoundingClientRect().height > 0) return true;
    if (element.matches('summary')) return false;
    element.closest('details')?.setAttribute('open', '');
    return true;
  });
  if (!there) return;
  await button.click({ timeout: 8000 });
  await tab.page.waitForTimeout(300);
  await tab.check();
  summary.buttons += 1;
});
await Promise.all([...new Set([...tabs, ...desktop])].map((tab) => tab.page.context().close()));

// 3. Orders from beginning to end
const smsCode = async (phone) => {
  const { verificationCodes } = await (await fetch(`http://127.0.0.1:${PORTS.auth}/emulator/v1/projects/${projectId}/verificationCodes`)).json();
  return verificationCodes.filter((item) => item.phoneNumber === `+92${phone.slice(1)}`).at(-1).code;
};
const rules = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: PORTS.firestore } });
const saved = async (name, number) => {
  let found;
  await rules.withSecurityRulesDisabled(async (context) => { found = (await getDocs(collection(context.firestore(), name))).docs.map((item) => item.data()).find((item) => item.orderNumber === number); });
  return found;
};
const expectOrder = async (tab, name, number, wanted) => {
  const order = await saved(name, number);
  if (!order) { report(tab.place, `${number} is not in the database`); return; }
  Object.entries(wanted).forEach(([key, value]) => { if (order[key] !== value) report(tab.place, `${number}: ${key} is ${order[key]}, not ${value}`); });
  summary.orders += 1;
};
const customer = ACCOUNTS.find(({ uid }) => uid === 'customer');

// Filters live in the address: Back from a product shows the same products and choices again
const findInMenu = async (tab) => {
  const { page } = tab;
  const cards = () => page.locator('.cards > li').count();
  const wanted = async (place, count) => {
    await page.getByRole('status').getByText(`${count} product`).waitFor();
    await page.waitForLoadState('load'); // the styles too
    await settle(page);
    if (await cards() !== count) report(tab.place, `${place}: ${await cards()} products, not ${count}`);
  };
  await open(tab, '/');
  await page.locator('.kinds').getByRole('link', { name: 'Birthday' }).click();
  await page.getByRole('heading', { level: 1, name: /Birthday cakes/ }).waitFor();
  if (await page.getByText('Hidden cake').count()) report(tab.place, 'A hidden cake can be seen');
  await open(tab, '/menu?occasion=Birthday');
  await wanted('occasion', 3);
  const filters = page.locator('.filters');
  if (await filters.locator('summary').isVisible()) await filters.locator('summary').click();
  await page.getByLabel('Type').selectOption('Birthday Cakes');
  await page.getByLabel('Sort by').selectOption('price-high');
  await page.getByRole('button', { name: 'Show results' }).click();
  await wanted('occasion and type', 2);
  await checkPage(tab);
  const query = new URL(page.url()).search;
  if (query !== '?occasion=Birthday&type=Birthday+Cakes&sort=price-high') report(tab.place, `The address is ${query}`);
  await page.locator('.cards a').first().click();
  await page.getByRole('button', { name: 'Add to cart' }).waitFor();
  await page.goBack();
  await wanted('Back', 2);
  if (new URL(page.url()).search !== query) report(tab.place, 'Back lost the filters');
  if (await page.getByLabel('Type').inputValue() !== 'Birthday Cakes') report(tab.place, 'Back lost the choice in the form');
  await page.getByRole('link', { name: 'Remove Birthday Cakes' }).click();
  await wanted('one filter removed', 3);
  await page.goBack();
  await wanted('Back to both filters', 2);
  if (await page.getByLabel('Type').inputValue() !== 'Birthday Cakes') report(tab.place, 'The form does not show the filters of the address');
  await page.getByLabel('Search the menu').fill('pizza');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await wanted('nothing', 0);
  await page.getByText('Nothing on the menu fits all of this.').waitFor();
  await checkPage(tab);
  await page.getByRole('link', { name: 'Clear all' }).click();
  await page.waitForURL(`${base}/menu`);
};

// SHOTS=folder: pictures for people, on a computer and on a phone
const shots = async (page, name) => {
  if (!process.env.SHOTS) return;
  const size = page.viewportSize();
  for (const [kind, width, height] of [['computer', 1280, 800], ['phone', 375, 812]]) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: path.join(process.env.SHOTS, `${name}-${kind}.png`), fullPage: true });
  }
  await page.setViewportSize(size);
};

const dayIn = (n) => new Date(Date.now() + (n * 24 + 5) * 3600000).toISOString().slice(0, 10); // in Pakistan
const guestOrder = async (tab) => {
  const { page } = tab;
  await open(tab, '/?utm_source=instagram&utm_campaign=eid');
  await page.getByLabel('Search the menu').fill('chocolate buttercream');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('link', { name: /Chocolate Truffle Cake/ }).click();
  await page.getByRole('radio', { name: /^3 lb/ }).check();
  await page.getByLabel(/Message on the cake/).fill('Happy Birthday Sana');
  await page.locator('input[type=file]').setInputFiles({ name: 'cake.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('MZ not a picture') });
  await page.getByText('This file cannot be used.').waitFor();
  await page.locator('input[type=file]').setInputFiles(path.join(root, 'customer-app/assets/logo.png'));
  await page.locator('.photo-field img').waitFor();
  await page.getByText('Soft and fresh.').waitFor();
  await checkPage(tab);
  await shots(page, 'product');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'Open the cart' }).click();
  // the choice is changed in the cart, without taking the cake out
  await page.getByRole('button', { name: 'Edit Chocolate Truffle Cake' }).click();
  await page.getByRole('radio', { name: /^2 lb/ }).check();
  await page.getByLabel(/Message on the cake/).fill('Happy Birthday Sara');
  await checkPage(tab);
  await shots(page, 'cart-edit');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByText('Not chosen yet').waitFor();
  await shots(page, 'cart');
  await page.getByLabel('Home delivery').check();
  await page.getByRole('link', { name: 'Go to checkout' }).click();
  await page.getByRole('button', { name: /Place order/ }).click();
  await page.getByText('Please enter your name.').waitFor();
  await checkPage(tab);
  await page.getByLabel('Name').fill('Nida');
  await page.getByLabel('Mobile number').fill('0333 1112222');
  await page.getByLabel('Address').fill('House 5, Area One');
  await page.getByLabel('City').fill('Lahore');
  await page.getByLabel('Area', { exact: true }).selectOption('Area One');
  await page.getByLabel(/Landmark/).fill('Opposite the school');
  await page.getByLabel(/Google Maps link/).fill('https://maps.app.goo.gl/Example1');
  await page.getByLabel(/Write to me on WhatsApp/).check();
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'checkout.png'), fullPage: true });
  // a cake with a picture needs 24 hours: today cannot be chosen, 60 days ahead can
  await page.getByLabel('Day', { exact: true }).fill(dayIn(0));
  await page.getByText(/is not possible \(too soon\)/).waitFor();
  await page.getByLabel('Day', { exact: true }).fill(dayIn(61));
  await page.getByLabel('Time').selectOption({ index: 3 });
  await page.getByLabel('WhatsApp', { exact: true }).check();
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'checkout-filled.png'), fullPage: true });
  await page.getByRole('button', { name: /Place order/ }).click();
  await page.waitForURL(/order-confirmation/);
  await checkPage(tab);
  const number = await page.locator('.number b').innerText();
  await expectOrder(tab, 'orders', number, { source: 'website', status: 'awaiting_confirmation', confirmBy: 'whatsapp', userId: 'guest', totalAmount: 3240, advanceRequired: 1620, phoneVerified: false, deliveryFee: 0, fulfillmentType: 'delivery', deliveryArea: 'Area One', slot: '16:00-19:00', landmark: 'Opposite the school', mapLink: 'https://maps.app.goo.gl/Example1', whatsappUpdates: true, userName: 'Nida', userPhone: '03331112222' });
  await page.getByRole('heading', { name: 'Please pay PKR 1,620 in advance' }).waitFor();
  if (!decodeURIComponent(await page.getByRole('link', { name: 'Confirm on WhatsApp' }).getAttribute('href')).includes(number)) report(tab.place, 'The WhatsApp message has no order number');
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'confirmation.png'), fullPage: true });
  await page.getByText(/We never ask for your OTP or PIN/).first().waitFor();
  const { products, attribution, campaign, client } = await saved('orders', number) || {};
  if (products?.[0]?.customization?.message !== 'Happy Birthday Sara' || !products[0].customization.designImageUrl) report(tab.place, 'The message or picture is missing in the order');
  if (!JSON.stringify([attribution, campaign, client]).includes('instagram')) report(tab.place, 'The campaign is missing in the order');
  // the same person, on another phone
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await open(tab, '/track');
  await page.getByLabel('Order number').fill(number.toLowerCase());
  await page.getByLabel('Mobile number of the order').fill('03331112223');
  await page.getByRole('button', { name: 'Show my order' }).click();
  await page.locator('p.problem:not(:empty)').first().waitFor(); // somebody else's number
  await page.getByLabel('Mobile number of the order').fill('+92 333 1112222');
  await page.getByRole('button', { name: 'Show my order' }).click();
  await page.locator('.found').waitFor();
  await checkPage(tab);
};

const customerOrder = async (tab) => {
  const { page } = tab;
  await open(tab, '/account');
  await page.getByLabel('Email').fill(customer.email);
  await page.getByLabel('Password').fill('wrong-password');
  const login = page.locator('form').getByRole('button', { name: 'Log in' });
  await login.click();
  await page.locator('p.problem:not(:empty)').first().waitFor();
  await page.getByLabel('Password').fill(customer.password);
  await login.click();
  await page.getByRole('heading', { name: 'My details' }).waitFor();
  await checkPage(tab);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Saved.').waitFor();
  await page.getByRole('button', { name: 'Add an address' }).click();
  await page.getByLabel('Address').fill('Street 9');
  await page.getByLabel('City').fill('Multan');
  const phones = page.getByLabel('Mobile number');
  await phones.last().fill('03001234567');
  await page.getByRole('button', { name: 'Save address' }).click();
  await page.getByText('Street 9, Multan').waitFor();
  await page.getByRole('button', { name: 'Remove Street 9' }).click();
  await page.getByText('Street 9, Multan').waitFor({ state: 'detached' });
  await withCart(tab, '/cart');
  for (const name of ['Pink Glazed Donut', 'Not on the menu any more']) await page.locator('.lines li', { hasText: name }).getByRole('button', { name: /Remove/ }).click();
  await page.getByRole('link', { name: 'Go to checkout' }).click();
  await page.getByLabel('I collect it').check();
  if (!await page.getByLabel('Name').inputValue()) await page.getByLabel('Name').fill('Sara');
  await page.getByLabel('Mobile number').fill('03001234567');
  await page.getByLabel('Day', { exact: true }).fill(dayIn(5));
  await page.getByLabel('Time').selectOption({ index: 1 });
  await page.getByRole('button', { name: /Place order/ }).dblclick(); // one order, also with two presses
  await page.waitForURL(/order-confirmation/);
  const number = await page.locator('.number b').innerText();
  await expectOrder(tab, 'orders', number, { source: 'website', userId: 'customer', totalAmount: 6480, deliveryFee: 0, fulfillmentType: 'pickup' });
  await open(tab, '/account/orders');
  await page.locator('.orders a', { hasText: number }).click();
  await page.getByRole('button', { name: 'Cancel order' }).waitFor();
  await checkPage(tab);
  await page.getByRole('button', { name: 'Cancel order' }).click();
  await page.getByRole('button', { name: 'Yes, cancel it' }).click();
  await page.locator('.ended').waitFor();
  let status; // the page shows it a moment before the server has it
  for (let i = 0; i < 20 && !/cancel/i.test(status); i += 1) { status = (await saved('orders', number))?.status; await page.waitForTimeout(250); }
  if (!/cancel/i.test(status)) report(tab.place, `${number} is still ${status}`);
  await page.getByRole('button', { name: 'Order again' }).click();
  await page.waitForURL(/\/cart/);
  await page.locator('.lines li', { hasText: 'Chocolate Truffle Cake' }).waitFor();
  await open(tab, '/account');
  await page.getByRole('button', { name: 'Log out' }).click();
  await page.getByText('Use the same email and password').waitFor();
};

// From a picture of an earlier cake to the filled-in form
const similarCake = async (tab) => {
  const { page } = tab;
  await open(tab, '/our-cakes?occasion=wedding');
  if (await page.locator('.works > li').count() !== 1) report(tab.place, 'The choice of an occasion shows other cakes');
  await page.getByRole('link', { name: /Order something similar/ }).click();
  await page.getByLabel('Occasion', { exact: true }).waitFor();
  if (await page.getByLabel('Occasion', { exact: true }).inputValue() !== 'Wedding') report(tab.place, 'The occasion is not filled in');
  await page.locator('#main form:not([role=search]) input[type=date]').first().fill(new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10));
  await page.getByLabel('Time').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Next' }).click();
  const value = await page.getByLabel('Weight in lb', { exact: true }).inputValue();
  if (value !== '25') report(tab.place, `The weight is "${value}" and not 25`);
  for (const [path, status] of [['/occasion/halloween', 404], ['/photo/portfolio/w0', 200], ['/photo/portfolio/hidden', 404], ['/photo/reviews/waiting', 404], ['/photo/settings/global', 404]]) {
    const got = (await fetch(base + path)).status;
    if (got !== status) report(path, `answers ${got}, not ${status}`);
  }
};
const customRequest = async (tab) => {
  const { page } = tab;
  await open(tab, '/');
  await page.getByRole('textbox', { name: 'Words on the cake' }).fill('Eid Mubarak');
  await page.getByRole('button', { name: 'Blue' }).click();
  await page.getByLabel('Guests').fill('35');
  const inFourDays = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);
  await page.locator('#cake-date').fill(inFourDays);
  if (!/7 lb in 2 tiers/.test(await page.locator('.estimate').innerText())) report(tab.place, 'The first page does not count for 35 guests');
  await shots(page, 'cake-home');
  await page.getByRole('link', { name: 'Ask for this cake' }).click();
  const next = async (heading) => { await page.getByRole('button', { name: 'Next' }).click(); await page.getByRole('heading', { level: 2, name: heading }).waitFor(); await checkPage(tab); await shots(page, `cake${heading.source.replace(/\W+/g, '-')}`); };
  const expectValue = async (label, value) => { const found = await page.getByLabel(label, { exact: true }).inputValue(); if (found !== value) report(tab.place, `${label} is "${found}" and not "${value}"`); };
  await page.getByLabel('Occasion', { exact: true }).waitFor();
  await expectValue('Date', inFourDays);
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByText('Please choose an occasion.').waitFor();
  await checkPage(tab);
  await page.getByLabel('Occasion', { exact: true }).selectOption('Eid');
  await page.getByLabel('Time').selectOption({ index: 1 });
  await next(/Guests and size/);
  for (const [guests, pounds] of [['9', '2'], ['17', '3.5'], ['200', '40'], ['35', '7']]) {
    await page.getByLabel('How many guests?').fill(guests);
    await expectValue('Weight in lb', pounds);
  }
  await next(/Design and flavour/);
  await expectValue('Words on the cake (optional)', 'Eid Mubarak');
  await expectValue('Colours (optional)', 'Blue icing');
  await page.locator('input[type=file]').first().setInputFiles({ name: 'cake.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') });
  await page.getByText('This file cannot be used.').waitFor();
  await page.getByLabel(/Anything else/).fill('Blue, with a small boat');
  await next(/Delivery or pickup/);
  await page.reload();
  await page.getByRole('heading', { level: 2, name: /Delivery or pickup/ }).waitFor(); // a refresh loses nothing
  await page.getByRole('button', { name: 'Back' }).click();
  await expectValue('Anything else (optional)', 'Blue, with a small boat');
  await next(/Delivery or pickup/);
  await page.getByLabel('Home delivery').check();
  await page.getByLabel('Area', { exact: true }).selectOption('Area One');
  await page.getByLabel('Hall or venue (optional)').fill('Example Hall');
  await page.getByLabel('Address', { exact: true }).fill('House 1, Example Street');
  await next(/Contact/);
  await page.getByLabel('Name', { exact: true }).fill('Omar');
  await page.getByLabel('Mobile number').fill('03334445555');
  await next(/Review/);
  await page.getByRole('button', { name: 'Ask for a price' }).click();
  await page.getByText('Thank you, we have your request').waitFor();
  await shots(page, 'cake-sent');
  await checkPage(tab);
  const number = await page.locator('.number b').innerText();
  if (!decodeURIComponent(await page.getByRole('link', { name: 'Send it on WhatsApp' }).getAttribute('href')).includes(number)) report(tab.place, 'The WhatsApp message has no reference number');
  await expectOrder(tab, 'customOrders', number, { source: 'website', userName: 'Omar', userId: 'guest', confirmBy: 'whatsapp', specialInstructions: 'Blue, with a small boat', guests: 35, venue: 'Example Hall', fulfillmentType: 'delivery' });
  await page.getByRole('link', { name: 'See my request' }).click();
  await page.getByLabel('Mobile number of the order').fill('03334445555');
  await page.getByRole('button', { name: 'Show my order' }).click();
  await page.locator('.found').waitFor();
  await checkPage(tab);
};

// A customer with a password and a guest with a mobile number both delete themselves
const deleting = async (tab) => {
  const { page } = tab;
  const email = `leaver${started}@example.test`;
  await open(tab, '/account?next=/delete-account');
  await page.getByRole('button', { name: 'New account' }).click();
  await page.getByLabel('Name').fill('Leaver');
  await page.getByLabel('Mobile number').fill('03335556666');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel(/Password/).fill('pass1234');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL((url) => url.pathname === '/delete-account');
  await page.getByRole('heading', { name: 'Delete it now' }).waitFor();
  const button = page.getByRole('button', { name: 'Delete my account' });
  await page.getByLabel('Password').fill('wrong-password');
  await button.click();
  await page.getByText(/Please tick the box/).waitFor();
  await page.getByLabel(/cannot be undone/).check();
  await button.click();
  await page.getByText('This password is not right.').waitFor();
  if (process.env.SHOTS) await page.locator('#main .form').screenshot({ path: path.join(process.env.SHOTS, 'delete-form.png') });
  await checkPage(tab);
  await page.getByLabel('Password').fill('pass1234');
  await button.click();
  await page.getByRole('heading', { name: 'Your account is deleted' }).waitFor();
  await checkPage(tab);
  await open(tab, '/account');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('pass1234');
  await page.locator('form').getByRole('button', { name: 'Log in' }).click();
  await page.getByText(/does not match your registered account/).waitFor();

  await open(tab, '/delete-account');
  await page.getByLabel('Mobile number').fill('03336667777');
  await page.getByLabel(/cannot be undone/).check();
  await page.getByRole('button', { name: /Send me a code/ }).click();
  await page.getByLabel(/Code from the SMS/).waitFor();
  await page.getByLabel(/Code from the SMS/).fill(await smsCode('03336667777'));
  await button.click();
  await page.getByRole('heading', { name: 'Your account is deleted' }).waitFor();
};

// The form only writes the message: it opens WhatsApp and saves nothing
const contactForm = async (tab) => {
  const { page } = tab;
  for (const name of ['delivery', 'faq', 'refunds', 'contact']) {
    await open(tab, `/${name}`);
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `page-${name}.png`), fullPage: true });
  }
  await page.evaluate(() => { window.open = (link) => { window.opened = link; return null; }; });
  await page.getByRole('button', { name: 'Send on WhatsApp' }).click();
  await page.getByText('Please enter your name.').waitFor();
  await page.getByLabel('Name').fill('Nida');
  await page.getByLabel('Message').fill('Do you make eggless cakes?');
  await page.getByRole('button', { name: 'Send on WhatsApp' }).click();
  const link = decodeURIComponent(await page.evaluate(() => window.opened || ''));
  if (!/^https:\/\/wa\.me\/923001234567\?text=.*eggless.*Name: Nida/s.test(link)) report(tab.place, `Wrong WhatsApp link: ${link}`);
  await checkPage(tab);
};

const journeys = (only === 'sizes' ? [] : [['guest order', guestOrder, PHONE], ['menu filters', findInMenu, PHONE], ['menu filters on a computer', findInMenu, DESKTOP], ['contact form', contactForm, PHONE], ['delete account', deleting, PHONE], ['customer order', customerOrder, DESKTOP], ['custom cake', customRequest, PHONE], ['similar cake', similarCake, PHONE]]);
// Three at a time: with more, the computer is slower than any phone and pages seem to hang
await Promise.all(Array.from({ length: 3 }, async () => { for (let next = journeys.shift(); next; next = journeys.shift()) {
  const [name, job, viewport] = next;
  const tab = await newTab(viewport, wrongTries);
  tab.place = name;
  try { await job(tab); } catch (error) {
    report(name, `CRAWLER ${error.message.split('\n').slice(0, 3).join(' ')}`);
    if (process.env.SHOTS) await tab.page.screenshot({ path: path.join(process.env.SHOTS, `${name}.png`), fullPage: true });
  }
  await tab.page.context().close();
} }));

// 4. Speed on a cheap phone with slow 4G (the numbers of Lighthouse's mobile test)
const speeds = [];
for (const url of only === 'orders' ? [] : ['/', '/menu', inSitemap.find((item) => item.startsWith('/product/'))]) {
  const context = await browser.newContext({ viewport: PHONE, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.addInitScript(() => {
    window.__speed = { lcp: 0, cls: 0, press: 0 };
    new PerformanceObserver((list) => { window.__speed.lcp = list.getEntries().at(-1).startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((list) => list.getEntries().forEach((entry) => { if (!entry.hadRecentInput) window.__speed.cls += entry.value; })).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((list) => list.getEntries().forEach((entry) => { if (entry.interactionId) window.__speed.press = Math.max(window.__speed.press, entry.duration); })).observe({ type: 'event', durationThreshold: 16, buffered: true });
  });
  await page.goto(base + url, { waitUntil: 'networkidle' });
  const { lcp } = await page.evaluate(() => window.__speed);
  const button = page.getByRole('button', { name: 'Add to cart' });
  if (await button.count()) await button.click();
  await page.mouse.wheel(0, 3000);
  await page.waitForTimeout(1200);
  const { cls, press } = await page.evaluate(() => window.__speed);
  speeds.push(`${url}: largest picture or text ${Math.round(lcp)} ms, movement ${cls.toFixed(3)}${press ? `, press ${press} ms` : ''}`);
  if (lcp > 2500 || !lcp) report(`slow 4G ${url}`, `SLOW ${Math.round(lcp)} ms`);
  if (cls > 0.1) report(`slow 4G ${url}`, `THE PAGE JUMPS ${cls.toFixed(3)}`);
  if (press > 200) report(`slow 4G ${url}`, `SLOW BUTTON ${press} ms`);
  await context.close();
}

// 5. The visits above were counted by the real server function
if (!only) await rules.withSecurityRulesDisabled(async (context) => {
  const counted = (await getDocs(collection(context.firestore(), 'visitCounts'))).docs.reduce((all, day) => ({ ...all, ...day.data() }), {});
  for (const step of ['website_visit', 'website_product', 'website_cart', 'website_checkout', 'instagram_visit']) if (!(counted[step] > 0)) report('visits', `${step} was not counted`);
});

await browser.close();
await rules.cleanup();
server.kill();
printProblems();
console.log(`\nSpeed on a cheap phone with slow 4G:\n  ${speeds.join('\n  ')}`);
console.log(`\nVisited ${summary.pages} pages, pressed ${summary.buttons} buttons, checked ${summary.orders} orders in ${Math.round((Date.now() - started) / 1000)} s: ${problems.size} problem(s)`);
process.exit(problems.size ? 1 : 0);
