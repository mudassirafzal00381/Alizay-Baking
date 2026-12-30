// The correction of the saved menu (tools/catalog): what it changes, and that it can be undone
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { fingerprint, NOT_OURS, productChanges, spell } from '../../tools/catalog/changes.js';
import { isMissing, makePlan, undoFields } from '../../tools/catalog/fix.js';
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

it('corrects only the contact details in Settings, and can take it back', () => {
  const saved = { id: 'global', whatsapp: '03000000000', phone: CONTACT.phone, deliveryFee: 250 };
  const plan = makePlan({ settings: [saved, { id: 'app', paused: false }] }, CONTACT_RULES);
  expect(plan).toHaveLength(1);
  expect(Object.keys(plan[0].after).sort()).toEqual(['address', 'email', 'facebook', 'instagram', 'whatsapp']);
  expect(plan[0].after.whatsapp).toBe(CONTACT.phone);
  const { back } = undoFields(plan[0], { ...saved, ...plan[0].after });
  expect(back.whatsapp).toBe('03000000000');
  expect(isMissing(back.address)).toBe(true);
});
