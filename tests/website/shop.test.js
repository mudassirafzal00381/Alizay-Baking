// The website's menu comes from the same products and settings as the app and the admin panel.
import { readFile } from 'node:fs/promises';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mayShow } from '../../website/src/lib/site.js';
import { findCategory, FRESH_FOR, getFreshShop, inCategory, kept, loadQuestions, loadShop, LOOKING, ORDERING, searchProducts, toMenu } from '../../website/src/lib/shop.js';
import { loadPhoto } from '../../website/src/lib/photo.js';
import { pickDatabase } from '../../website/src/lib/database.js';
import { calculateCartTotals } from '../../customer-app/src/utils/pricing.js';
import { priceCart } from '../../website/src/lib/client/cart.js';
import { PROJECTS } from '../../customer-app/src/firebase/environments.js';

// Next.js gives an expired copy once more; `saved` is such a copy
const saved = vi.hoisted(() => ({ value: null }));
vi.mock('next/cache', () => ({ unstable_cache: (load) => async (...args) => saved.value ?? load(...args) }));

const encode = (value) => {
  if (value === null) return { nullValue: null };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (typeof value === 'object') return { mapValue: { fields: fieldsOf(value) } };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  return { stringValue: value };
};
const fieldsOf = (data) => Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encode(value)]));
const UPDATED = '2026-12-26T10:00:00Z';

let docs;
let asked;
// Answers like Firestore: only the fields that were asked for, two documents per page
beforeEach(() => {
  process.env.SHOP_DATABASE = 'local';
  asked = [];
  saved.value = null;
  vi.stubGlobal('fetch', async (address, options) => {
    const url = new URL(address);
    asked.push(url);
    // Reviews are asked for with a query, because the rules only give out approved ones
    if (url.pathname.endsWith(':runQuery')) {
      const { select, where, from } = JSON.parse(options.body).structuredQuery;
      const rows = Object.entries(docs).filter(([key, data]) => key.startsWith(`${from[0].collectionId}/`) && data[where.fieldFilter.field.fieldPath] === where.fieldFilter.value.booleanValue);
      return Response.json([{ readTime: UPDATED }, ...rows.map(([key, data]) => ({ document: { name: `x/${key}`, updateTime: UPDATED, fields: fieldsOf(Object.fromEntries(select.fields.map(({ fieldPath }) => [fieldPath, data[fieldPath] ?? null]))) } }))]);
    }
    const path = url.pathname.split('/documents/')[1];
    const wanted = url.searchParams.getAll('mask.fieldPaths');
    const toDoc = ([key, data]) => ({ name: `x/${key}`, updateTime: UPDATED, fields: fieldsOf(Object.fromEntries(Object.entries(data).filter(([field]) => wanted.includes(field)))) });
    if (path.includes('/') && docs[path] && (docs[path].shown === false || docs[path].isApproved === false)) return new Response('', { status: 403 }); // the rules
    if (path.includes('/')) return docs[path] ? Response.json(toDoc([path, docs[path]])) : new Response('', { status: 404 });
    const all = Object.entries(docs).filter(([key]) => key.startsWith(`${path}/`));
    const start = Number(url.searchParams.get('pageToken') || 0);
    return Response.json({ documents: all.slice(start, start + 2).map(toDoc), ...(all.length > start + 2 ? { nextPageToken: String(start + 2) } : {}) });
  });
  docs = {
    'products/cake': { name: 'Truffle Cake', category: 'Birthday Cakes', price: 999, discount: 7, stock: 5, featured: true, image: 'data:image/png;base64,AAAA' },
    'products/cookie': { name: 'Cookie', category: 'Cookies', price: '90', stock: 0 },
    'products/unpriced': { name: 'Forgotten', category: 'Cookies', price: 0 },
    'categories/a': { name: 'Birthday Cakes', status: 'Active' },
    'categories/b': { name: 'Old', status: 'Inactive' },
    'settings/global': { storeName: 'Alizay Baking', phone: '0300', customPricingTiers: [{ name: 'Sponge', price: 1200 }, { name: '', price: 5 }], secretNote: 'x' },
  };
});

describe('menu', () => {
  it('shows every page of products, with the price that the app asks for', async () => {
    const { products, categories, settings } = await loadShop();
    expect(products.map((item) => item.name)).toEqual(['Truffle Cake', 'Cookie']); // nothing is sold for 0
    const inApp = calculateCartTotals([{ productPrice: 999, discount: 7, sizeMultiplier: 1, quantity: 1 }]).subtotal;
    expect(products[0]).toMatchObject({ price: inApp, fullPrice: 999, priceUnit: 'lb', inStock: true, featured: true });
    expect(products[1]).toMatchObject({ price: 90, priceUnit: 'piece', inStock: false });
    expect(categories.map((item) => item.name)).toEqual(['Birthday Cakes']);
    expect(settings.tiers).toEqual([{ name: 'Sponge', price: 1200 }]);
    expect(settings.secretNote).toBeUndefined();
  });

  it('never loads the photos together with the menu, and reads it again soon', async () => {
    const { products } = await loadShop();
    expect(asked.some((url) => url.searchParams.getAll('mask.fieldPaths').includes('image'))).toBe(false);
    expect(products[0].photo).toBe(`/photo/products/cake?v=${Date.parse(UPDATED)}`);
    expect(FRESH_FOR).toBeLessThan(60);
  });

  it('does not let a visitor wait for the database when the menu is a few minutes old, but never orders with it', async () => {
    saved.value = { ...await loadShop(), loadedAt: Date.now() - 5 * 60000 };
    docs['products/cake'].price = 2000;
    asked.length = 0;
    expect((await getFreshShop(LOOKING)).products[0].fullPrice).toBe(999);
    expect(asked).toEqual([]);
    expect((await getFreshShop(ORDERING)).products[0].fullPrice).toBe(2000);
    saved.value.loadedAt = Date.now() - 11 * 60000;
    expect((await getFreshShop(LOOKING)).products[0].fullPrice).toBe(2000);
    for (const page of ['cart', 'checkout', 'custom-cake']) expect(await readFile(new URL(`../../website/src/app/${page}/page.js`, import.meta.url), 'utf8')).not.toMatch(/getShop\(/);
  });

  it('keeps the menu of each database apart', async () => {
    const before = process.env.SHOP_DATABASE;
    process.env.SHOP_DATABASE = 'staging';
    const staging = kept('shop');
    process.env.SHOP_DATABASE = 'production';
    expect(kept('shop')).not.toEqual(staging);
    process.env.SHOP_DATABASE = before;
    expect(await readFile(new URL('../../website/src/lib/shop.js', import.meta.url), 'utf8')).not.toMatch(/unstable_cache\([^\n]*, \['/);
  });

  it('is never older than a minute where somebody orders, also when nobody visited for hours', async () => {
    saved.value = { ...await loadShop(), loadedAt: Date.now() - 3 * 3600000 };
    docs['products/cake'].price = 2000;
    expect((await getFreshShop()).products[0].fullPrice).toBe(2000);
    // an old menu is better than none
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', async () => new Response('', { status: 500 }));
    expect((await getFreshShop()).products[0].fullPrice).toBe(999);
  });

  it('has stars only from approved reviews of real customers', async () => {
    Object.assign(docs, {
      'reviews/real': { productId: 'cake', rating: 4, userId: 'u1', isApproved: true }, 'reviews/second': { productId: 'cake', rating: 5, userId: 'u2', isApproved: true },
      'reviews/waiting': { productId: 'cake', rating: 1, userId: 'u3', isApproved: false }, 'reviews/sample': { productId: 'cookie', rating: 5, isApproved: true },
    });
    const { products } = await loadShop();
    expect(products.map((item) => item.rating)).toEqual([{ count: 2, average: 4.5 }, { count: 0, average: 0 }]);
  });

  it('gives several occasions to the customer and to the checkout', async () => {
    Object.assign(docs['products/cake'], { occasion: 'Old', occasions: ['Birthday', 'Eid'], flavours: ['Chocolate'] });
    Object.assign(docs, { 'quick_actions/a': { label: 'Eid' }, 'quick_actions/b': { label: 'Corporate' } });
    const { products, occasions } = await loadShop();
    expect(products[0]).toMatchObject({ occasions: ['Birthday', 'Eid'], flavours: ['Chocolate'] });
    expect(occasions).toEqual(['Eid']); // Corporate has no product, Birthday is not switched on
    expect(toMenu(products).cake.occasions).toEqual(['Birthday', 'Eid']);
  });

  it('finds products by any of their words, and by category', async () => {
    const { products, categories } = await loadShop();
    expect(searchProducts(products, ' TRUFFLE birthday ').map((item) => item.id)).toEqual(['cake']);
    expect(searchProducts(products, 'truffle cookie')).toEqual([]);
    expect(inCategory(products, categories[0]).map((item) => item.id)).toEqual(['cake']);
  });

  it('asks the questions that the bakery saved for a custom cake, or the ones of the app', async () => {
    docs['builderConfig/birthday cakes'] = { fields: [{ id: '1', name: 'Shape', type: 'select', options: 'Round, Heart' }] };
    const [birthday, other] = await loadQuestions([{ name: 'Birthday Cakes' }, { name: 'Cookies' }]);
    expect(birthday.fields).toEqual([{ name: 'Shape', type: 'select', options: 'Round, Heart' }]);
    expect(other.fields.length).toBeGreaterThan(0);
  });

  it('works before the settings are saved, and does not hide a broken database as an empty shop', async () => {
    delete docs['settings/global'];
    expect((await loadShop()).settings).toMatchObject({ storeName: 'Alizay Baking', tiers: [] });
    vi.stubGlobal('fetch', async () => new Response('', { status: 500 }));
    await expect(loadShop()).rejects.toThrow('500');
  });
});

it('finds a category at its old, misspelled address', () => {
  const categories = [{ name: 'Cupcakes' }, { name: 'Wedding Cakes' }];
  expect(findCategory(categories, 'cupcakes')).toEqual({ category: categories[0], moved: false });
  expect(findCategory(categories, 'cup-cake')).toEqual({ category: categories[0], moved: true });
  expect(findCategory(categories, 'weednig-cakes')).toEqual({ category: categories[1], moved: true });
  expect(findCategory(categories, 'pizza').category).toBeUndefined();
  // before the menu is corrected
  expect(findCategory([{ name: 'cup cake' }], 'cup-cake').moved).toBe(false);
});

it('never even asks for the payment accounts: they are told on WhatsApp only', async () => {
  await loadShop();
  const settings = asked.find((url) => url.pathname.includes('/settings/global'));
  expect(settings.searchParams.getAll('mask.fieldPaths')).toContain('deliveryFee');
  expect(settings.searchParams.getAll('mask.fieldPaths')).not.toContain('paymentAccounts');
});

describe('cart', () => {
  it('uses today\'s prices, and leaves out what cannot be bought', async () => {
    const menu = toMenu((await loadShop()).products);
    const cart = [
      { lineId: '1', productId: 'cake', quantity: 2, customization: { size: '2lb' }, price: 1 },
      { lineId: '2', productId: 'cookie', quantity: 5 },
      { lineId: '3', productId: 'gone', quantity: 1 },
    ];
    const sum = calculateCartTotals([{ productPrice: 999, discount: 7, sizeMultiplier: 2, quantity: 2 }]);
    expect(priceCart(cart, menu, 'delivery')).toMatchObject({ subtotal: sum.subtotal, deliveryFee: 300, total: sum.subtotal + 300 });
    expect(priceCart(cart, menu, 'pickup').deliveryFee).toBe(0);
    // a whole cake with one price is not multiplied by a weight
    expect(priceCart([cart[0]], { ...menu, cake: { ...menu.cake, priceUnit: 'piece' } }).subtotal).toBe(sum.subtotal / 2);
    expect(priceCart(cart, menu).soldOut.map((line) => line.lineId)).toEqual(['2', '3']);
  });
});

describe('photos', () => {
  it('gives the saved picture', async () => {
    expect(await loadPhoto('products', 'cake')).toEqual({ type: 'image/png', body: Buffer.from('AAAA', 'base64') });
  });

  it.each(['data:image/svg+xml;base64,AAAA', 'data:text/html;base64,AAAA', 'javascript:alert(1)', 'https://example.com/a.png', 'http://firebasestorage.googleapis.com/a', '../../../.env', 5, undefined])('shows "Photo coming soon" instead of %s', async (image) => {
    const loads = [];
    const answer = global.fetch;
    vi.stubGlobal('fetch', (address, options) => { loads.push(String(address)); return answer(address, options); });
    docs['products/cake'].image = image;
    const photo = await loadPhoto('products', 'cake');
    expect(photo.type).toBe('image/png');
    expect(photo.body.equals(await readFile(new URL('../../website/assets/photo-soon.png', import.meta.url)))).toBe(true);
    expect(loads.filter((address) => !address.includes('/documents/'))).toEqual([]); // nothing was fetched from there
  });

  it('never shows a computer-made picture of the app as if it were our cake', async () => {
    docs['products/cake'].image = '/images/pink_donut.png';
    expect((await loadPhoto('products', 'cake')).body.equals(await readFile(new URL('../../website/assets/photo-soon.png', import.meta.url)))).toBe(true);
  });

  it('gives a drawing that is built into the app to a category', async () => {
    docs['categories/a'].image = 'chocolate_cake';
    expect((await loadPhoto('categories', 'a')).body.equals(await readFile(new URL('../../customer-app/assets/categories/chocolate_cake.png', import.meta.url)))).toBe(true);
  });

  it('describes the photo, and says so when there is none', async () => {
    docs['products/cake'].photoAlt = 'Chocolate cake with roses';
    docs['products/cookie'].hasPhoto = false;
    const { products } = await loadShop();
    expect(products.map((item) => item.photoAlt)).toEqual(['Chocolate cake with roses', 'Cookie: photo coming soon']);
  });

  it.each([['users', 'customer'], ['products', '../users/customer'], ['products', 'a/b'], ['products', '']])('does not read %s/%s', async (collection, id) => {
    expect(await loadPhoto(collection, id)).toBeNull();
    expect(asked).toEqual([]);
  });
});

it('is in Google only where the owner has said yes, never from this computer or a preview', async () => {
  const site = 'https://alizay-baking.netlify.app';
  expect(mayShow({ SHOP_DATABASE: 'staging', SHOW_IN_GOOGLE: 'yes' }, site)).toBe(true);
  expect(mayShow({ SHOP_DATABASE: 'production' }, site)).toBe(false);
  expect(mayShow({ SHOP_DATABASE: 'local', SHOW_IN_GOOGLE: 'yes' }, site)).toBe(false);
  expect(mayShow({ SHOP_DATABASE: 'production', SHOW_IN_GOOGLE: 'yes' }, 'http://localhost:3200')).toBe(false);
  // On Netlify the yes stands only under the website itself; previews use [build.environment]
  const parts = (await readFile(new URL('../../netlify.toml', import.meta.url), 'utf8')).split(/^(?=\[)/m).filter((part) => /^ +SHOW_IN_GOOGLE/m.test(part));
  expect(parts.map((part) => part.split(/\r?\n/)[0])).toEqual(['[context.production.environment]']);
});

it('uses the real bakery only in a real build', () => {
  expect(pickDatabase('dev', {})).toBe('local');
  expect(pickDatabase('build', {})).toBe('production');
  expect(pickDatabase('build', { VERCEL_ENV: 'preview' })).toBe('staging');
  expect(pickDatabase('build', { DATABASE: 'local' })).toBe('local');
  expect(pickDatabase('build', { NETLIFY: 'true', CONTEXT: 'production' })).toBe('staging');
});

it('shows the test menu on Netlify, never the real bakery', async () => {
  const settings = await readFile(new URL('../../netlify.toml', import.meta.url), 'utf8');
  expect(settings).toMatch(/^ {2}DATABASE = "staging"$/m);
  // Public web keys that Netlify would otherwise stop the build for
  for (const { apiKey } of [PROJECTS.production, PROJECTS.staging]) expect(settings).toContain(apiKey);
});
