// @vitest-environment jsdom
// Proof of real work: the first page, pages of occasions, portfolio, reviews, About, tracking.
// The main rule: what the owner has not entered is not on the website.
import { existsSync } from 'node:fs';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadPhoto } from '../../website/src/lib/photo.js';
import { LANDINGS, leadWordsFor, productsFor, questionsAbout, servingsGuide, startingPrice } from '../../website/src/lib/occasions.js';
import { answerWords, statusGuide, statusWords } from '../../website/src/lib/tracking.js';
import { shopWindow, toProduct, toReviews, toVoices, withPhotos } from '../../website/src/lib/shop.js';
import { similarTo } from '../../website/src/lib/similar.js';
import { SOCIAL, socialPages } from '../../customer-app/src/utils/shopFacts.js';
import { CONTACT } from '../../tools/catalog/contact.js';
import { socialLinks } from '../../website/src/lib/contact.js';
import { cakeDraft } from '../../website/src/lib/client/cakeDraft.js';
import { getTimeline, WAITING_STATUS } from '../../customer-app/src/utils/timeline.js';
import { ORDER_STATUS } from '../../customer-app/src/constants/orderConstants.js';
import Progress from '../../website/src/components/Progress.js';
import About from '../../website/src/app/about/page.js';
import Home from '../../website/src/app/page.js';
import Occasion from '../../website/src/app/occasion/[name]/page.js';
import OurCakes from '../../website/src/app/our-cakes/page.js';
import sitemap from '../../website/src/app/sitemap.js';

const now = vi.hoisted(() => ({ shop: {}, voices: [] }));
vi.mock('../../website/node_modules/next/link.js', () => ({ default: ({ prefetch: _, ...rest }) => <a {...rest} /> }));
vi.mock('../../website/node_modules/next/image.js', () => ({ default: ({ preload: _, ...rest }) => <img {...rest} /> }));
vi.mock('../../website/node_modules/next/navigation.js', () => ({ notFound: () => { throw new Error('404'); } }));
vi.mock('../../website/src/components/CakeMaker.js', () => ({ default: () => null }));
vi.mock('../../website/src/lib/shop.js', async (load) => ({ ...await load(), getShop: async () => now.shop, getVoices: async () => now.voices }));

const product = (id, data) => toProduct({ id, name: id, category: 'Birthday Cakes', price: 1500, occasions: ['Birthday'], ...data }, {});
const work = (id, data) => ({ id, title: `Cake ${id}`, occasion: 'Birthday', pounds: 3, serves: 15, price: 4500, tiers: 1, flavour: 'Chocolate', atEvent: false, photo: `/photo/portfolio/${id}`, ...data });
const NOBODY = { name: '', hasPhoto: false, photo: '', story: '', experience: '', hygiene: '', sourcing: '', events: '', shopPhoto: null };
beforeEach(() => {
  cleanup();
  cakeDraft.write(undefined);
  now.voices = [];
  now.shop = { products: [product('truffle'), product('cookie', { category: 'Cookies', price: 90 })], categories: [{ id: 'c', name: 'Birthday Cakes' }], occasions: ['Birthday'], sliders: [], works: [], about: NOBODY,
    settings: { storeName: 'Alizay Baking', whatsapp: '03001234567', tiers: [], deliveryFee: 300, freeDeliveryAbove: 0 } };
});

describe('first page', () => {
  it('says where we are, the starting price and how early to order, next to both buttons', async () => {
    const { container } = render(await Home());
    const hero = container.querySelector('.hero');
    for (const words of ['Muzaffargarh', 'From PKR 1,500 per lb', 'At least 24 hours']) expect(hero).toHaveTextContent(words);
    expect(within(hero).getAllByRole('link').map((link) => link.textContent)).toEqual(['See the menu', 'Design your own']);
    expect(container.querySelector('.where')).toHaveTextContent('Cake delivery in Muzaffargarh');
    expect(container.querySelector('.where')).toHaveTextContent('PKR 300');
  });

  it('has no section without real content', async () => {
    const { container } = render(await Home());
    for (const part of ['.voices', '.baker', '.wall']) expect(container.querySelector(part)).toBeNull();
    expect(container).not.toHaveTextContent(/bestseller|customers say|celebrations|cakes we have made/i);
  });

  it('shows photos, reviews and the baker as soon as they are entered', async () => {
    now.shop.works = [work('a', { atEvent: true }), work('b')];
    now.shop.about = { ...NOBODY, name: 'Test Baker', experience: 'Baking since 2015.' };
    now.voices = toVoices([{ id: 'g', userName: 'Hina Malik', comment: 'Very good', source: 'Google', addedBy: 'owner', occasion: 'Birthday', rating: 5 }]);
    const { container } = render(await Home());
    expect(screen.getByText('From real celebrations')).toBeInTheDocument();
    expect(container.querySelectorAll('.wall li')).toHaveLength(1); // only the one from an event
    expect(container.querySelector('.voices')).toHaveTextContent('Hina Malik, Birthday, 5 out of 5');
    expect(container.querySelector('.baker')).toHaveTextContent('Test Baker bakes your cake');
  });

  it('shows real cakes instead of drawings at the top, and other ones further down', async () => {
    now.shop.works = [work('a'), work('b')];
    expect(render(await Home()).container.querySelectorAll('.treats svg')).toHaveLength(3); // too few: the drawings stay
    cleanup();
    now.shop.works = [...'abcdefgh'].map((id) => work(id));
    const { container } = render(await Home());
    expect([...container.querySelectorAll('.treats img')].map((img) => img.alt)).toEqual(['Cake a, made by us', 'Cake b, made by us', 'Cake c, made by us']);
    expect(container.querySelector('.treats svg')).toBeNull();
    expect([...container.querySelectorAll('.wall h3')].map((name) => name.textContent)).toEqual(['Cake d', 'Cake e', 'Cake f', 'Cake g', 'Cake h']);
  });

  it('shows two real cakes to couples, and only when there are wedding cakes to order', async () => {
    expect(render(await Home()).container.querySelector('.big-day')).toBeNull();
    cleanup();
    now.shop.products = [product('rose', { category: 'Wedding Cakes' })];
    now.shop.categories = [{ id: 'w', name: 'Wedding Cakes' }];
    const part = render(await Home()).container.querySelector('.big-day');
    expect(part.querySelector('svg')).toBeNull();
    const photos = [...part.querySelectorAll('img')];
    expect(photos).toHaveLength(2);
    photos.forEach((img) => { expect(img.alt).toMatch(/made by us$/); expect(existsSync(`website/public${img.getAttribute('src')}`)).toBe(true); });
    expect(within(part).getByRole('link', { name: 'See wedding cakes' })).toHaveAttribute('href', '/occasion/wedding');
  });

  it('takes the picture of an occasion from our own cakes first', () => {
    const products = [product('truffle'), product('ring', { occasions: ['Wedding'] })];
    const photos = withPhotos(['Birthday', 'Wedding'], products, [work('mine')]).map(({ photo }) => photo);
    expect(photos).toEqual(['/photo/portfolio/mine', products[1].photo]);
  });

  it('claims bestsellers only when the owner has marked at least three', () => {
    const list = ['a', 'b', 'c', 'd'].map((id, i) => product(id, { bestseller: i < 3 }));
    expect(shopWindow(list)).toMatchObject({ title: 'Our bestsellers', products: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] });
    expect(shopWindow(list.slice(1))).toMatchObject({ title: 'From our menu', products: [{ id: 'b' }, { id: 'c' }, { id: 'd' }] });
    expect(shopWindow([product('a', { bestseller: true, stock: 0 }), ...list.slice(1)]).title).toBe('From our menu');
  });

  it('takes the starting price from a cake in stock, never from a cookie, and invents none', () => {
    expect(startingPrice([product('a'), product('b', { price: 1200, stock: 0 }), product('c', { category: 'Cookies', price: 90 })])).toMatchObject({ amount: 1500, cake: true });
    expect(startingPrice([product('c', { category: 'Cookies', price: 90 })])).toMatchObject({ amount: 90, cake: false });
    expect(startingPrice([])).toBeNull();
  });
});

describe('pages of occasions', () => {
  const open = async (name) => render(await Occasion({ params: Promise.resolve({ name }) }));

  it.each(LANDINGS.map(({ slug, name }) => [slug, name]))('%s has price, guide, time, questions and both buttons', async (slug, name) => {
    now.shop.products = [product('cake', { occasions: [name] })];
    now.shop.works = [work('mine', { occasion: name }), work('other', { occasion: 'Nothing' })];
    const { container } = await open(slug);
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.querySelector('.head')).toHaveTextContent('From PKR 1,500 per lb');
    expect(container.querySelectorAll('.guide li')).toHaveLength(4);
    expect(container.querySelectorAll('details').length).toBeGreaterThanOrEqual(5);
    expect(screen.getByText('Cake mine')).toBeInTheDocument();
    expect(container.querySelector('.head img')).toHaveAttribute('alt', 'Cake mine, made by us');
    expect(container.querySelector('.head svg')).toBeNull();
    expect(screen.queryByText('Cake other')).toBeNull();
    expect(decodeURIComponent(screen.getByRole('link', { name: 'Ask on WhatsApp' }).href)).toContain('wa.me/923001234567?text=Assalam');
    fireEvent.click(container.querySelector('.head .main'));
    expect(cakeDraft.read()).toMatchObject({ occasion: name, step: 0 });
  });

  it('promises no price without a product, and finds every question of the list', async () => {
    now.shop.products = [];
    const { container } = await open('eid');
    expect(container).not.toHaveTextContent('From PKR');
    for (const landing of LANDINGS) expect(questionsAbout(landing, now.shop.settings)).toHaveLength(landing.ask.length + landing.own.length);
  });

  it('needs three days for a wedding, and the servings of the settings', () => {
    expect(leadWordsFor('Wedding', {}).short).toBe('3 days');
    expect(leadWordsFor('Birthday', {}).short).toBe('24 hours');
    expect(leadWordsFor('Eid', {}).long).toContain('2 to 3 days');
    expect(servingsGuide({}, [2, 12])).toEqual([{ pounds: 2, people: expect.stringContaining('8 to 12'), tiers: 1 }, { pounds: 12, people: expect.stringContaining('48 to 72'), tiers: 3 }]);
  });

  it('answers 404 for other names, and the map of the website has every occasion, but no empty portfolio', async () => {
    await expect(open('halloween')).rejects.toThrow('404');
    expect(productsFor('Birthday', [product('x', { stock: 0 })])).toEqual([]);
    now.shop.occasions = [];
    const paths = (await sitemap()).map(({ url }) => new URL(url).pathname);
    expect(paths).toContain('/occasion/birthday');
    expect(paths).toContain('/occasion/eid');
    expect(paths).not.toContain('/our-cakes');
  });
});

describe('portfolio', () => {
  const open = async (query = {}) => render(await OurCakes({ searchParams: Promise.resolve(query) }));

  it('speaks of no price paid when none is known', async () => {
    now.shop.works = [work('a', { price: 0 })];
    expect((await open()).container.querySelector('.lead')).toHaveTextContent('Every photo is our own work. The price depends on its weight and design');
  });

  it('shows occasion, weight, people and the real price, and leaves out what is not known', async () => {
    now.shop.works = [work('a'), work('b', { occasion: 'Wedding', pounds: 0, serves: 0, price: 0 })];
    const { container } = await open();
    const [first, second] = container.querySelectorAll('.works li');
    expect(container.querySelector('.lead')).toHaveTextContent('The price is what that cake cost');
    expect(first).toHaveTextContent('Birthday: 3 lb, for 15 people');
    expect(first).toHaveTextContent('PKR 4,500 paid for this cake');
    expect(second.textContent).toBe('Cake bWeddingOrder something similar');
    cleanup();
    expect((await open({ occasion: 'wedding' })).container.querySelectorAll('.works li')).toHaveLength(1);
  });

  it('does not exist while it is empty', async () => { await expect(open()).rejects.toThrow('404'); });

  it('"Order something similar" fills in the form and keeps what was typed', async () => {
    cakeDraft.write({ name: 'Sara', notes: 'No nuts please', date: '2027-01-20', tiers: 3 });
    now.shop.works = [work('a')];
    await open();
    const link = screen.getByRole('link', { name: 'Order something similar to Cake a' });
    expect(link).toHaveAttribute('href', '/custom-cake');
    fireEvent.click(link);
    expect(cakeDraft.read()).toMatchObject({ occasion: 'Birthday', guests: '15', pounds: '3', tiers: 1, flavour: 'Chocolate', name: 'Sara', date: '2027-01-20', kind: 'cake', step: 0 });
    fireEvent.click(link); // twice does not repeat the sentence
    expect(cakeDraft.read().notes).toBe('Something similar to "Cake a" from your pictures.\nNo nuts please');
    expect(similarTo(work('c', { pounds: 0, serves: 0, tiers: 0, occasion: '' }), null)).toEqual({ pounds: null, tiers: null, flavour: 'Chocolate', notes: 'Something similar to "Cake c" from your pictures.' });
  });
});

describe('reviews', () => {
  const ROWS = [
    { id: 'app', userId: 'u', userName: 'Sara Khan', rating: 4, comment: 'Soft', productId: 'cake', createdAt: '2026-12-02' },
    { id: 'google', userName: 'Hina Malik', comment: 'Lovely', source: 'Google', sourceLink: 'https://maps.app.goo.gl/x', addedBy: 'owner', occasion: 'Wedding', hasPhoto: true, productId: 'cake', rating: 5 },
    { id: 'sample', userName: 'Nobody', rating: 5, comment: 'A sample' },
    { id: 'odd', userName: 'X', rating: 5, comment: 'Unknown source', addedBy: 'owner', source: 'A friend' },
    { id: 'bad', userName: 'Y', comment: 'Bad link', source: 'WhatsApp', sourceLink: 'javascript:alert(1)', addedBy: 'owner' },
  ];
  it('never shows the samples, says where a review was written, and invents no stars', () => {
    const voices = toVoices(ROWS);
    expect(voices.map((item) => item.id).sort()).toEqual(['app', 'bad', 'google']);
    expect(voices[0]).toMatchObject({ id: 'google', source: 'Google', photo: expect.stringContaining('/photo/reviews/google'), link: 'https://maps.app.goo.gl/x' });
    expect(voices.find(({ id }) => id === 'app')).toMatchObject({ name: 'Sara', source: 'our app' });
    expect(voices.find(({ id }) => id === 'bad')).toMatchObject({ rating: 0, link: '' });
    expect(toVoices(ROWS, 'Wedding').map((item) => item.id)).toEqual(['google']);
  });
  it('a review entered by the bakery is not a review of a product', () => { expect(toReviews(ROWS, 'cake').map((item) => item.id)).toEqual(['app']); });
  it('links to the pages of the bakery, and what Settings says comes first', () => {
    expect(socialLinks(socialPages({ instagram: 'https://instagram.com/new', facebook: ' ' }))).toEqual([['Instagram', 'https://instagram.com/new'], ['Facebook', SOCIAL.facebook], ['TikTok', SOCIAL.tiktok]]);
    expect(SOCIAL).toEqual({ facebook: CONTACT.facebook, instagram: CONTACT.instagram, tiktok: CONTACT.tiktok });
  });
  it('links to Google and Instagram', () => { expect(socialLinks({ instagram: 'https://instagram.com/x', googleLink: 'https://g.page/x' }).map(([name]) => name)).toEqual(['Instagram', 'Google']); });
});

describe('photos of proof', () => {
  const answer = (status, image) => vi.stubGlobal('fetch', vi.fn(async () => (status === 200 ? Response.json({ name: 'x/a', fields: image ? { image: { stringValue: image } } : {} }) : new Response('', { status }))));
  it('gives out what the database shows, and nothing for a hidden cake or a waiting review', async () => {
    process.env.SHOP_DATABASE = 'local';
    answer(200, 'data:image/jpeg;base64,AAAA');
    expect((await loadPhoto('portfolio', 'a')).type).toBe('image/jpeg');
    answer(403);
    expect(await loadPhoto('portfolio', 'a')).toBeNull();
    expect(await loadPhoto('reviews', 'a')).toBeNull();
    answer(200); // no tile instead of proof
    expect(await loadPhoto('settings', 'about')).toBeNull();
  });
  it('reads no other settings', async () => {
    answer(200, 'data:image/jpeg;base64,AAAA');
    expect(await loadPhoto('settings', 'global')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('about', () => {
  it('has only the parts that the owner has written', async () => {
    const { container, rerender } = render(await About());
    expect(container).not.toHaveTextContent(/hygiene|kitchen|experience|our story|ingredients/i);
    now.shop.about = { ...NOBODY, name: 'Test Baker', hasPhoto: true, photo: '/photo/settings/about', hygiene: 'We wash everything.' };
    rerender(await About());
    expect(screen.getByRole('heading', { name: 'A clean kitchen' })).toBeInTheDocument();
    expect(screen.getByAltText('Test Baker')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Our story' })).toBeNull();
  });
});

describe('tracking', () => {
  it('explains every status that an order or a request can have', () => {
    for (const key of Object.values(ORDER_STATUS).map((one) => one.key ?? one)) if (key !== 'cancelled') expect(statusWords({}, key) || WAITING_STATUS[key], key).toBeTruthy();
    for (const order of [{}, { isCustomRequest: true }, { fulfillmentType: 'pickup' }]) for (const { key } of getTimeline(order)) expect(statusWords(order, key), key).toBeTruthy();
    expect(statusGuide().flatMap(([, steps]) => steps).every(([name, words]) => name && words)).toBe(true);
    expect(statusWords({ fulfillmentType: 'pickup' }, 'out_for_delivery')).toContain('ready');
  });
  it('names a number of hours only when the owner has promised it', () => {
    expect(answerWords({})).toContain('8:00 AM');
    expect(answerWords({})).not.toMatch(/within/);
    expect(answerWords({ replyWithin: 3 })).toContain('within 3 hours');
  });
  it('tells a waiting customer when the answer comes, and nobody else', () => {
    const { container, rerender } = render(<Progress order={{ status: 'placed' }} answer="We confirm soon." />);
    expect(container).toHaveTextContent('We confirm soon.');
    rerender(<Progress order={{ status: 'baking' }} answer="We confirm soon." />);
    expect(container).not.toHaveTextContent('We confirm soon.');
  });
});
