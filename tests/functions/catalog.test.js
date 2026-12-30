// The correction of the saved menu (tools/catalog): what it changes, and that it can be undone
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { fingerprint, NOT_OURS, productChanges, spell } from '../../tools/catalog/changes.js';
import { GROUP_RULES, newOccasions } from '../../tools/catalog/occasions.js';
import { canDelete, isMissing, makePlan, undoFields } from '../../tools/catalog/fix.js';
import { newWorks, PHOTO_RULES, PRODUCT_PHOTOS, WORKS } from '../../tools/catalog/works.js';
import { CONTACT, CONTACT_RULES } from '../../tools/catalog/contact.js';

const MENU = {
  products: [
    { id: 'a', name: 'Choclate Loaded Cake', category: 'Chocolate Cake', price: 3500, image: 'data:image/png;base64,AAAA' },
    { id: 'b', name: 'Gold Dust Pink Glazed Donuts', category: 'donuts', price: 90, discount: 5, image: '/images/pink_donut.png' },
    { id: 'c', name: 'Caramel Cupcake', category: 'cup cake', price: 1500, description: 'Full of flavor. Set of 6 cupcakes available', image: '' },
    { id: 'd', name: 'Rose', category: 'weednig cakes', price: 4500, priceUnit: 'piece', image: 'https://example.test/own.jpg' },
  ],
  categories: [{ id: 'x', name: 'cup cake' }, { id: 'y', name: 'Cookies' }],
  quick_actions: [{ id: 'q', label: 'Wedding ', category: 'weednig cakes' }],
};
const apply = (item, plan, path) => ({ ...item, ...plan.find((change) => change.path === path)?.after });

it('corrects names, categories and units, and takes away pictures that are not ours', () => {
  const plan = makePlan(MENU);
  const after = (path) => plan.find((change) => change.path === path)?.after;
  expect(after('products/a')).toEqual({ name: 'Chocolate Loaded Cake', priceUnit: 'lb', hasPhoto: true });
  expect(after('products/b')).toEqual({ category: 'Donuts', priceUnit: 'piece', image: '', hasPhoto: false });
  expect(after('products/c')).toEqual({ category: 'Cupcakes', description: 'Full of flavour. Set of 6 cupcakes available', priceUnit: 'box', unitCount: 6, hasPhoto: false });
  expect(after('products/d')).toEqual({ category: 'Wedding Cakes', hasPhoto: true }); // the bakery's own unit stays
  expect(after('categories/x')).toEqual({ name: 'Cupcakes' });
  expect(after('categories/y')).toBeUndefined();
  expect(after('quick_actions/q')).toEqual({ category: 'Wedding Cakes', label: 'Wedding' });
  expect(JSON.stringify(plan)).not.toMatch(/"(price|discount)"/);
});

it('has nothing left to do the second time', () => {
  const plan = makePlan(MENU);
  const done = Object.fromEntries(Object.entries(MENU).map(([name, docs]) => [name, docs.map((item) => apply(item, plan, `${name}/${item.id}`))]));
  expect(makePlan(done)).toEqual([]);
});

it('goes back to exactly what was there, and leaves alone what the bakery changed since', () => {
  const backup = JSON.parse(JSON.stringify(makePlan(MENU))); // as it comes out of the file
  for (const change of backup) {
    const [name, id] = change.path.split('/');
    const { id: _, ...before } = MENU[name].find((item) => item.id === id);
    const { back } = undoFields(change, { ...before, ...change.after });
    const restored = { ...before, ...change.after, ...back };
    for (const key of Object.keys(restored)) if (isMissing(restored[key])) delete restored[key];
    expect(restored).toEqual(before);
  }
  const donuts = backup.find((change) => change.path === 'products/b');
  expect(undoFields(donuts, { ...donuts.after, image: 'new photo' })).toMatchObject({ skipped: ['image'], back: { category: 'donuts' } });
});

it('never touches a new photo of the bakery', () => {
  expect(productChanges({ name: 'Teddy Bear Cake', image: 'data:image/png;base64,NEW' })).not.toHaveProperty('image');
  expect(NOT_OURS[fingerprint('/images/pink_donut.png')]).toMatch('Sweet Blossom');
});

it('spells one way', () => {
  expect(spell('Creame with colors, a colorful favorite Flavor')).toBe('Cream with colours, a colourful favourite Flavour');
  expect(spell('Creamed, brownies')).toBe('Creamed, brownies');
});

// Words that customers and the bakery read; names of fields in the code ("themeColor") stay
it('has no known misspelling in the questions, labels and texts', async () => {
  const files = ['customer-app/src/utils/builder.js', 'customer-app/src/screens/home/HomeScreen.js', 'src/pages/BuilderOptions.jsx', 'src/pages/Settings.jsx', 'src/pages/Orders.jsx', 'src/utils/slips.js', 'src/pages/CustomOrders.jsx', 'src/pages/Messages.jsx', 'website/src/app/page.js', 'website/src/components/CakeMaker.js', 'website/src/components/ChooseProduct.js', 'website/src/components/CustomCakeForm.js'];
  for (const file of files) expect(await readFile(new URL(`../../${file}`, import.meta.url), 'utf8'), file).not.toMatch(/Creame\b|Choclate|(?<=[>'" ])(Flavors?|Colors?)(?=[<'":, ])/);
});

it('gives every product its type, occasions and flavours, and can take it back', () => {
  const menu = {
    products: [{ id: 'RR6dRH1eSRmcmWRDOY9l', name: 'Teddy Bear Cake', category: 'Baby Cake', occasion: 'Birthday ', price: 1400 }, { id: 'new', name: 'Added later', category: 'Baby Cake' }],
    categories: [{ id: 'a', name: 'Chocolate Cake', status: 'Active' }, { id: 'b', name: 'Baby Cake', status: 'Active' }, { id: 'c', name: 'cup cake' }],
    quick_actions: [{ id: 'q', label: 'Birthday ', category: 'Cake' }, { id: 'r', label: 'Customize', category: 'custom_builder' }],
  };
  const plan = makePlan(menu, GROUP_RULES, newOccasions);
  const after = (path) => plan.find((change) => change.path === path)?.after;
  expect(after('products/RR6dRH1eSRmcmWRDOY9l')).toEqual({ category: 'Cakes', occasions: ['Birthday', 'Baby Shower', 'Kids'], occasion: 'Birthday', flavours: [] });
  expect(after('products/new')).toBeUndefined();
  expect([after('categories/a'), after('categories/b'), after('categories/c')]).toEqual([{ name: 'Cakes' }, { status: 'Inactive' }, { name: 'Cupcakes' }]);
  expect([after('quick_actions/q'), after('quick_actions/r')]).toEqual([{ label: 'Birthday', category: 'Cakes' }, undefined]);
  const eid = plan.find((change) => change.path === 'quick_actions/eid');
  expect(eid.isNew).toBe(true);
  expect(after('quick_actions/birthday')).toBeUndefined(); // is there already
  expect(canDelete(eid, { ...eid.after })).toBe(true);
  expect(canDelete(eid, { ...eid.after, emoji: 'x' })).toBe(false);
  expect(canDelete(plan[0], plan[0].after)).toBe(false); // never a product
});

it('corrects only the contact details in Settings, and can take it back', () => {
  const saved = { id: 'global', whatsapp: '03000000000', phone: CONTACT.phone, deliveryFee: 250 };
  const plan = makePlan({ settings: [saved, { id: 'app', paused: false }] }, CONTACT_RULES);
  expect(plan).toHaveLength(1);
  expect(Object.keys(plan[0].after).sort()).toEqual(['address', 'email', 'facebook', 'instagram', 'tiktok', 'whatsapp']);
  expect(plan[0].after.whatsapp).toBe(CONTACT.phone);
  const { back } = undoFields(plan[0], { ...saved, ...plan[0].after });
  expect(back.whatsapp).toBe('03000000000');
  expect(isMissing(back.address)).toBe(true);
});

it('adds our own cakes with real photos that fit into the database, and can take them back', () => {
  const other = { id: 'keep', name: 'Vanilla Cake', image: 'old', price: 1400 };
  const teddy = { id: 'RR6dRH1eSRmcmWRDOY9l', name: 'Teddy Bear Cake', image: '', hasPhoto: false, price: 1400 };
  const plan = makePlan({ products: [teddy, other], portfolio: [{ id: 'instagram-roses', title: 'Changed by the owner' }] }, PHOTO_RULES, newWorks);
  expect(plan.map(({ path }) => path)).not.toContain('products/keep');
  expect(plan.map(({ path }) => path)).not.toContain('portfolio/instagram-roses'); // is there already
  const cakes = plan.filter(({ isNew }) => isNew);
  expect(cakes).toHaveLength(WORKS.length - 1);
  for (const { after } of cakes) {
    expect(after.image).toMatch(/^data:image\/jpeg;base64,/);
    expect(after.image.length).toBeLessThan(400000); // the limit of the admin panel
    expect([after.price, after.pounds, after.serves, after.atEvent]).toEqual([0, 0, 0, false]); // nothing invented
  }
  expect(canDelete(cakes[0], { ...cakes[0].after })).toBe(true);
  const { back } = undoFields(plan[0], { ...teddy, ...plan[0].after });
  expect(back).toMatchObject({ image: '', hasPhoto: false });
  expect(makePlan({ products: [{ ...teddy, ...plan[0].after }, { ...teddy, name: 'Another cake' }] }, PHOTO_RULES)).toEqual([]);
  for (const [, file] of Object.values(PRODUCT_PHOTOS)) expect(WORKS.map(([name]) => name)).toContain(file);
});
