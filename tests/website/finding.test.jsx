// @vitest-environment jsdom
// Occasions, search, filters, cards and offers, with the bakery's 41 products as they would be
// after the owner has approved the plan (tools/catalog/occasions.js).
import { readFile } from 'node:fs/promises';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { activeOffers } from '../../customer-app/src/utils/offers.js';
import { occasionsOf, shownOccasions } from '../../customer-app/src/utils/occasions.js';
import { PRODUCTS } from '../../tools/catalog/occasions.js';
import { activeChips, filterList, findProducts, menuPath, readFilters } from '../../website/src/lib/filters.js';
import { mistakes, searchProducts } from '../../website/src/lib/search.js';
import { hasOffers, toProduct, withPhotos } from '../../website/src/lib/shop.js';
import Footer from '../../website/src/components/Footer.js';
import Header from '../../website/src/components/Header.js';
import Products from '../../website/src/components/Products.js';
import MenuFinder from '../../website/src/components/MenuFinder.js';
import Menu from '../../website/src/app/menu/page.js';
import Offers from '../../website/src/app/offers/page.js';
import Home from '../../website/src/app/page.js';
import sitemap from '../../website/src/app/sitemap.js';

vi.mock('../../website/node_modules/next/link.js', () => ({ default: ({ prefetch: _, ...rest }) => <a {...rest} /> }));
vi.mock('../../website/node_modules/next/image.js', () => ({ default: ({ preload: _, ...rest }) => <img {...rest} /> }));
vi.mock('../../website/node_modules/next/navigation.js', async (load) => ({ ...await load(), usePathname: () => '/' }));
vi.mock('../../website/src/components/CartLink.js', () => ({ default: () => null }));
vi.mock('../../website/src/components/CakeMaker.js', () => ({ default: () => null }));
const shop = vi.hoisted(() => ({ now: {} }));
vi.mock('../../website/src/lib/shop.js', async (load) => ({ ...await load(), getShop: async () => shop.now, getVoices: async () => [] }));

let products;
const ids = (list) => list.map((item) => item.id).sort();
const forOccasion = (name) => ids(products.filter((item) => item.occasions.includes(name)));
beforeAll(async () => {
  const rows = (await readFile('docs/products-export.csv', 'utf8')).replace(/^\uFEFF/, '');
  const cells = [...rows.matchAll(/("(?:[^"]|"")*"|[^,\r\n]*)(,|\r?\n|$)/g)].reduce((all, [, cell, end]) => { all.at(-1).push(cell.startsWith('"') ? cell.slice(1, -1).replace(/""/g, '"') : cell); if (end !== ',') all.push([]); return all; }, [[]]);
  const [head, ...list] = cells.filter((row) => row.length > 3);
  products = list.map((row) => Object.fromEntries(head.map((key, i) => [key, row[i]]))).map(({ id, name, price, description }) => {
    const [occasions, flavours, category = 'Cakes'] = PRODUCTS[id];
    const box = /set of (\d+)/i.exec(description);
    return toProduct({ id, name, price: Number(price), description, category, occasions: Object.keys(occasions), flavours, ...(box ? { priceUnit: 'box', unitCount: Number(box[1]) } : {}) }, {});
  });
});
beforeEach(() => {
  const types = [...new Set(products.map((item) => item.category))].map((name) => ({ id: name, name, photo: '/x.jpg' }));
  shop.now = { products, categories: types, occasions: shownOccasions(products), settings: { storeName: 'Alizay Baking', tiers: [], whatsapp: '03001234567' }, sliders: [], works: [], about: { name: '', hasPhoto: false, shopPhoto: null } };
});
afterEach(cleanup);
const list = () => filterList(shop.now);
const find = (query) => { const all = list(); return findProducts(products, readFilters(Object.fromEntries(new URLSearchParams(query)), all), all); };

describe('occasion, type and flavour', () => {
  it('has all 41 products, each with a type, and a product can suit several occasions', () => {
    expect(products).toHaveLength(41);
    expect(new Set(products.map((item) => item.category))).toEqual(new Set(['Cakes', 'Wedding Cakes', 'Cupcakes', 'Cookies', 'Brownies', 'Donuts']));
    expect(products.find((item) => item.name === 'Teddy Bear Cake').occasions).toEqual(['Birthday', 'Baby Shower', 'Kids']);
  });

  it('still understands older products with one occasion', () => {
    expect(occasionsOf({ occasion: 'Birthday ' })).toEqual(['Birthday']);
    expect(occasionsOf({ occasion: 'Birthday', occasions: [] })).toEqual([]);
  });

  it('hides occasions without a product, or switched off by the bakery, and the button for custom cakes', () => {
    const some = [{ occasions: ['Eid', 'Birthday'] }, { occasions: ['Graduation'] }];
    expect(shownOccasions(some)).toEqual(['Birthday', 'Eid', 'Graduation']);
    expect(shownOccasions(some, [{ label: 'Graduation' }, { label: 'Birthday ' }, { label: 'Eid', status: 'Inactive' }, { label: 'Wedding' }, { label: 'Customize', category: 'custom_builder' }])).toEqual(['Birthday', 'Graduation']);
  });

  it('uses another photo for every occasion when it can', () => {
    const photos = withPhotos(shownOccasions(products), products.map((item) => ({ ...item, hasPhoto: true }))).map((item) => item.photo);
    expect(new Set(photos).size).toBe(photos.length);
  });
});

describe('search', () => {
  it('"birthday" finds all birthday products, however it is typed', () => {
    const all = forOccasion('Birthday');
    expect(all.length).toBeGreaterThan(8);
    for (const text of ['birthday', 'Birthday', 'birtday', 'brithday', 'birthdays']) expect(ids(searchProducts(products, text)), text).toEqual(all);
  });

  it.each([['choclate', 'Chocolate Fudge Cake'], ['aniversary', 'Romantic Heart Cake'], ['vanila', 'Vanilla Cake'], ['weding', 'Rose & Gold Tiered Wedding Cake'], ['cookeis', 'Oreo Cookies'], ['cupcake', 'Vanilla Cupcake'], ['cup cake', 'Vanilla Cupcake'], ['redvelvet', 'Red Velvet Cookies'], ['dounut', 'Classic Glazed Donut'], ['nutela', 'Nutella Brownie'], ['cake for wedding', 'Rose & Gold Tiered Wedding Cake']])('"%s" finds %s', (text, name) => {
    expect(searchProducts(products, text).map((item) => item.name)).toContain(name);
  });

  it('needs every word, puts names first, and does not guess wildly', () => {
    expect(ids(searchProducts(products, 'vanilla graduation'))).toEqual(forOccasion('Graduation'));
    expect(searchProducts(products, 'vanilla cake')[0].name).toMatch(/vanilla.*cake/i);
    for (const nothing of ['pizza', 'birthday pizza', 'zz', '???']) expect(searchProducts(products, nothing), nothing).toEqual([]);
    expect(searchProducts(products, '  ')).toHaveLength(41);
    expect([mistakes('cake', 'cake'), mistakes('birtday', 'birthday'), mistakes('brithday', 'birthday'), mistakes('abc', 'xyz')]).toEqual([0, 1, 1, 3]);
  });
});

describe('filters', () => {
  it('work together', () => {
    const found = find('occasion=Birthday&type=Cakes&price=501-1500&q=chocolate');
    expect(found.length).toBeGreaterThan(0);
    for (const item of found) expect(item).toMatchObject({ category: 'Cakes', occasions: expect.arrayContaining(['Birthday']), flavours: ['Chocolate'] });
    expect(found.every(({ price }) => price > 500 && price <= 1500)).toBe(true);
    expect(ids(found)).toEqual(ids(products.filter((item) => item.category === 'Cakes' && item.occasions.includes('Birthday') && item.price > 500 && item.price <= 1500 && item.flavours.includes('Chocolate'))));
  });

  it('knows how many people something is for, and how long it takes', () => {
    expect(find('people=1').every((item) => item.priceUnit === 'piece')).toBe(true);
    const some = find('people=4');
    expect(some.some((item) => item.priceUnit === 'box')).toBe(true);
    expect(some.some((item) => item.priceUnit === 'piece')).toBe(false);
    expect(find('people=13').every((item) => item.priceUnit === 'lb')).toBe(true);
    expect(find('ready=24').map((item) => item.name)).not.toContain('Rose & Gold Tiered Wedding Cake'); // 3 days
    expect(find('ready=24')).toHaveLength(40);
  });

  it('sorts by the price that is shown', () => {
    const prices = find('sort=price-low').map((item) => item.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(find('sort=price-high')[0].price).toBe(Math.max(...prices));
  });

  it('offers eggless only when a product is marked so, and leaves out what finds nothing', () => {
    expect(list().map(({ key }) => key)).not.toContain('eggless');
    shop.now.products = products.map((item, i) => (i ? item : { ...item, facts: { ...item.facts, badges: ['Eggless'] } }));
    expect(list().find(({ key }) => key === 'eggless').choices).toHaveLength(1);
    expect(list().find(({ key }) => key === 'people').choices.map(([value]) => value)).toEqual(['1', '4', '7', '13']);
  });

  it('ignores nonsense in the address', () => {
    expect(readFilters({ occasion: 'x', price: ['0-500', 'y'], sort: 'constructor', q: ' ', other: '1' }, list())).toEqual({ price: '0-500' });
    expect(readFilters({ occasion: 'birthday' }, list())).toEqual({ occasion: 'Birthday' });
  });

  it('every chip leads to the same page without that filter', () => {
    const filters = { q: 'cake', occasion: 'Birthday', price: '501-1500' };
    expect(activeChips(filters, list()).map(({ label, path }) => [label, path])).toEqual([
      ['"cake"', menuPath({ occasion: 'Birthday', price: '501-1500' })], ['Birthday', '/menu?q=cake&price=501-1500'], ['Price shown: PKR 501 to 1,500', '/menu?q=cake&occasion=Birthday'],
    ]);
  });
});

describe('menu page', () => {
  it('gives the form in the browser only plain data (functions make Next.js answer with an error)', async () => {
    const find = (node) => (node?.type === MenuFinder ? [node.props] : [node?.props?.children].flat(Infinity).filter(Boolean).flatMap(find));
    const [props] = find(await Menu({ searchParams: Promise.resolve({ occasion: 'Birthday' }) }));
    expect(props.filters).toEqual({ occasion: 'Birthday' });
    expect(JSON.parse(JSON.stringify(props))).toEqual(props);
  });

  const open = async (query) => render(await Menu({ searchParams: Promise.resolve(Object.fromEntries(new URLSearchParams(query))) }));
  it('shows the count, the chips, a way to clear, and keeps the choices in the form', async () => {
    await open('occasion=Birthday&type=Cupcakes');
    const count = products.filter((item) => item.category === 'Cupcakes' && item.occasions.includes('Birthday')).length;
    expect(screen.getByRole('status')).toHaveTextContent(`${count} products`);
    expect(document.querySelectorAll('.cards > li')).toHaveLength(count);
    expect(screen.getByLabelText('Occasion')).toHaveValue('Birthday');
    expect(screen.getByLabelText('Type')).toHaveValue('Cupcakes');
    expect(screen.getByLabelText('Remove Birthday')).toHaveAttribute('href', '/menu?type=Cupcakes');
    expect(screen.getByText('Clear all')).toHaveAttribute('href', '/menu');
    const form = screen.getByRole('search');
    expect([form.getAttribute('action'), form.getAttribute('method')]).toEqual(['/menu', null]); // a GET form: the choices go into the address
  });

  it('explains when nothing fits', async () => {
    await open('occasion=Wedding&type=Cookies');
    expect(screen.getByText('Nothing on the menu fits all of this.')).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('0 products');
  });
});

describe('cards', () => {
  it('show description, unit, servings, preparation and occasions; stars only from real reviews', () => {
    const cake = { ...products.find((item) => item.name === 'Teddy Bear Cake') };
    const box = products.find((item) => item.name === 'Vanilla Cupcake');
    const { container, rerender } = render(<Products products={[cake, box]} />);
    const [first, second] = container.querySelectorAll('li a');
    for (const text of ['PKR 1,400', 'per lb', 'A cute cake decorated', '1 lb serves 4 to 6', 'Order 24 hours ahead', 'Best for: Birthday, Baby Shower, Kids']) expect(first).toHaveTextContent(text);
    for (const text of ['per box of 6', '6 pieces']) expect(second).toHaveTextContent(text);
    expect(container.querySelector('.stars')).toBeNull();
    rerender(<Products products={[{ ...cake, rating: { count: 1, average: 4 } }]} />);
    expect(container.querySelector('.stars')).toHaveTextContent('4 out of 5 (1 review)');
  });
});

describe('home', () => {
  it('shows occasions first and types in their own section', async () => {
    render(await Home());
    const party = screen.getByText('What are you celebrating?').closest('section');
    expect(within(party).getByText('Birthday').closest('a')).toHaveAttribute('href', '/occasion/birthday');
    expect(within(party).queryByText('Cookies')).toBeNull();
    expect(within(party).queryByText('Wedding Cakes')).toBeNull();
    const types = screen.getByText('Or choose by type').closest('section');
    expect(within(types).getByText('Cookies').closest('a')).toHaveAttribute('href', '/category/cookies');
    // never one alone in the last row
    const tiles = party.querySelectorAll('.kinds li').length;
    const inRow = Number(party.querySelector('.kinds').style.getPropertyValue('--in-row'));
    expect(tiles % inRow).not.toBe(1);
  });
});

describe('offers', () => {
  const OFFER = { title: 'Party box', items: 'Cake 2 lb, 6 cupcakes, candles', price: 4200, from: '2027-01-10', until: '2027-01-12', terms: 'One per order.' };
  const at = (time) => Date.parse(`${time}:00+05:00`);
  it('count from the first to the last day in Pakistan, and only when complete', () => {
    const on = (time, offer = OFFER) => activeOffers({ offers: [offer] }, at(time)).length;
    expect([on('2027-01-09T23:59'), on('2027-01-10T00:01'), on('2027-01-12T23:59'), on('2027-01-13T00:01')]).toEqual([0, 1, 1, 0]);
    for (const missing of ['title', 'items', 'price', 'from', 'until', 'terms']) expect(on('2027-01-11T12:00', { ...OFFER, [missing]: '' }), missing).toBe(0);
    expect(activeOffers({ offers: [OFFER] }, at('2027-01-11T12:00'))[0].items).toEqual(['Cake 2 lb', '6 cupcakes', 'candles']);
  });

  const menus = () => { const offers = hasOffers(shop.now); const { container } = render(<><Header offers={offers} /><Footer settings={shop.now.settings} offers={offers} /></>); return container.querySelectorAll('a[href="/offers"]').length; };
  it('are not in the menus and not in the sitemap without an active one', async () => {
    expect(menus()).toBe(0);
    expect((await sitemap()).some(({ url }) => url.endsWith('/offers'))).toBe(false);
    render(await Offers());
    expect(screen.getByText('There is no offer at the moment.')).toBeVisible();
  });

  it('come back by themselves, with items, price, dates and terms', async () => {
    vi.useFakeTimers({ now: at('2027-01-11T12:00'), toFake: ['Date'] });
    shop.now.settings.offers = [OFFER];
    expect(menus()).toBe(3); // the top, the menu of a phone, the end of the page
    expect((await sitemap()).some(({ url }) => url.endsWith('/offers'))).toBe(true);
    render(await Offers());
    vi.useRealTimers();
    const card = screen.getByText('Party box').closest('li');
    for (const text of ['Cake 2 lb', '6 cupcakes', 'PKR 4,200', 'Sunday 10 January', 'Tuesday 12 January', 'One per order.']) expect(card).toHaveTextContent(text);
    expect(within(card).getByText('Order on WhatsApp')).toHaveAttribute('href', expect.stringContaining('Party%20box'));
  });
});
