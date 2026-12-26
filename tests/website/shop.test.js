// The website's menu comes from the same products and settings as the app and the admin panel.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadShop, FRESH_FOR } from '../../website/src/lib/shop.js';
import { loadPhoto } from '../../website/src/lib/photo.js';
import { pickDatabase } from '../../website/src/lib/database.js';
import { calculateCartTotals } from '../../customer-app/src/utils/pricing.js';

vi.mock('next/cache', () => ({ unstable_cache: (load) => load }));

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
  vi.stubGlobal('fetch', async (address) => {
    const url = new URL(address);
    asked.push(url);
    const path = url.pathname.split('/documents/')[1];
    const wanted = url.searchParams.getAll('mask.fieldPaths');
    const toDoc = ([key, data]) => ({ name: `x/${key}`, updateTime: UPDATED, fields: fieldsOf(Object.fromEntries(Object.entries(data).filter(([field]) => wanted.includes(field)))) });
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
    expect(products[0]).toMatchObject({ price: inApp, fullPrice: 999, unit: 'lb', inStock: true, featured: true });
    expect(products[1]).toMatchObject({ price: 90, unit: 'piece', inStock: false });
    expect(categories.map((item) => item.name)).toEqual(['Birthday Cakes']);
    expect(settings.tiers).toEqual([{ name: 'Sponge', price: 1200 }]);
    expect(settings.secretNote).toBeUndefined();
  });

  it('never loads the photos together with the menu, and is at most a minute old', async () => {
    const { products } = await loadShop();
    expect(asked.some((url) => url.searchParams.getAll('mask.fieldPaths').includes('image'))).toBe(false);
    expect(products[0].photo).toBe(`/photo/products/cake?v=${Date.parse(UPDATED)}`);
    expect(FRESH_FOR).toBeLessThan(60);
  });

  it('works before the settings are saved, and does not hide a broken database as an empty shop', async () => {
    delete docs['settings/global'];
    expect((await loadShop()).settings).toMatchObject({ storeName: 'Alizay Baking', tiers: [] });
    vi.stubGlobal('fetch', async () => new Response('', { status: 500 }));
    await expect(loadShop()).rejects.toThrow('500');
  });
});

describe('photos', () => {
  it('gives the saved picture', async () => {
    expect(await loadPhoto('products', 'cake')).toEqual({ type: 'image/png', body: Buffer.from('AAAA', 'base64') });
  });

  it.each(['data:image/svg+xml;base64,AAAA', 'data:text/html;base64,AAAA', 'javascript:alert(1)', 'https://example.com/a.png', 5])('refuses %s', async (image) => {
    docs['products/cake'].image = image;
    expect(await loadPhoto('products', 'cake')).toBeNull();
  });

  it.each([['users', 'customer'], ['products', '../users/customer'], ['products', 'a/b'], ['products', '']])('does not read %s/%s', async (collection, id) => {
    expect(await loadPhoto(collection, id)).toBeNull();
    expect(asked).toEqual([]);
  });
});

it('uses the real bakery only in a real build', () => {
  expect(pickDatabase('dev', {})).toBe('local');
  expect(pickDatabase('build', {})).toBe('production');
  expect(pickDatabase('build', { VERCEL_ENV: 'preview' })).toBe('staging');
  expect(pickDatabase('build', { DATABASE: 'local' })).toBe('local');
});
