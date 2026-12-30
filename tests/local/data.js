// Fills the emulator on this computer with example accounts and data.
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { PORTS, PROJECTS } from '../../src/firebase/environments.js';
import { DOCS } from '../e2e/seed.js';

const TILE = `data:image/png;base64,${readFileSync(new URL('../../customer-app/assets/categories/chocolate_cake.png', import.meta.url)).toString('base64')}`;
const day = (offset) => new Date(Date.now() + 5 * 3600000 + offset * 86400000).toISOString().slice(0, 10); // in Pakistan
const projectId = PROJECTS.local.projectId;
// Shop details and products with photos, so that the website looks like a real one
const EXAMPLE_SHOP = {
  'settings/global': {
    ...DOCS['settings/global'], storeName: 'Alizay Baking', playStoreLink: 'https://play.google.com/store/apps/details?id=com.alizaybaking.app', email: 'shop@example.test', phone: '03001234567', whatsapp: '03001234567',
    instagram: 'https://instagram.com/example', facebook: 'https://facebook.com/example', address: 'Shop 1, Example Street', foodLicence: 'EXAMPLE-1',
    openTime: '09:00', closeTime: '21:00',
    offers: [{ title: 'Example party box', items: 'Truffle cake 2 lb, 6 cookies, candles', price: 4200, from: day(-1), until: day(6), terms: 'One box per order. Not together with other offers.' }, { title: 'Offer of last month', items: 'Cake', price: 100, from: day(-40), until: day(-10), terms: 'Over.' }],
    customPricingTiers: [{ id: 'a', name: 'Standard sponge and cream', price: 1200 }, { id: 'b', name: 'Fondant art', price: 2000 }], showEstimate: true, extraTierPrice: 500,
  },
  'categories/wedding': { name: 'Wedding Cakes', status: 'Active', image: 'pink_wedding_cake' },
  'categories/donuts': { name: 'Donuts', status: 'Active' },
  'products/chocolate': { name: 'Chocolate Truffle Cake', category: 'Birthday Cakes', price: 1800, discount: 10, stock: 50, featured: true, image: 'chocolate_truffle', description: 'Dark chocolate cake with buttercream roses.', occasions: ['Birthday', 'Anniversary'], flavours: ['Chocolate'],
    leadHours: 6, ingredients: 'Flour, sugar, cocoa, eggs, butter, cream', allergens: ['Milk', 'Egg', 'Wheat (gluten)'], allergensChecked: true, sugarFree: 'order', halal: true },
  'products/royal': { name: 'Royal Wedding Cake', category: 'Wedding Cakes', price: 2500, stock: 50, featured: true, image: 'royal_wedding_cake', description: 'Tiered cake, made for your guest list.', occasions: ['Wedding', 'Engagement'], flavours: ['Vanilla'], flavourChoices: ['Vanilla', 'Red Velvet', 'Lemon'] },
  'products/cupcakes': { name: 'Vanilla Cupcakes', category: 'Donuts', price: 900, priceUnit: 'box', unitCount: 6, stock: 50, eggless: true, occasions: ['Birthday', 'Eid'], flavours: ['Vanilla'], description: 'Six cupcakes with vanilla cream.' },
  ...Object.fromEntries(['Wedding', 'Engagement', 'Anniversary', 'Eid', 'Corporate'].map((label) => [`quick_actions/${label.toLowerCase()}`, { label, emoji: '🎂', category: 'Birthday Cakes', status: 'Active' }])), // Corporate has no product
  'reviews/real': { userId: 'customer', userName: 'Sara Khan', productId: 'chocolate', productName: 'Chocolate Truffle Cake', rating: 4, comment: 'Soft and fresh.', isApproved: true, status: 'Approved' },
  'reviews/sample': { userName: 'Nobody', productId: 'royal', rating: 5, comment: 'A sample without a customer.', isApproved: true, status: 'Approved' },
  'reviews/google': { userName: 'Example Guest', comment: 'The cake looked like the picture and everybody liked it.', occasion: 'Birthday', source: 'Google', sourceLink: 'https://maps.app.goo.gl/Example1', rating: 5, image: TILE, hasPhoto: true, addedBy: 'owner', customerAgreed: true, isApproved: true, status: 'Approved', createdAt: new Date('2026-12-01') },
  'reviews/waiting': { userName: 'Waiting Guest', comment: 'Not approved yet.', source: 'WhatsApp', addedBy: 'owner', customerAgreed: true, isApproved: false, status: 'Pending' },
  'settings/about': { name: 'Example Baker', image: TILE, hasPhoto: true, story: 'An example story, only in the emulator.', experience: 'Example experience.', hygiene: 'Example of hygiene.' },
  'settings/shopfront': { image: TILE, hasPhoto: true, alt: 'Example shop' },
  ...Object.fromEntries([['Birthday', 'Pink cake with roses', 3], ['Birthday', 'Chocolate drip cake', 2], ['Wedding', 'White cake in three tiers', 25], ['Anniversary', 'Heart cake', 2], ['Eid', 'Eid cake with stars', 4], ['Baby Shower', 'Blue baby cake', 3]].map(([occasion, title, pounds], i) => [`portfolio/w${i}`, { title, occasion, pounds, serves: pounds * 5, price: pounds * 1500, tiers: pounds > 12 ? 3 : 1, flavour: i === 1 ? 'Chocolate' : '', atEvent: i < 5, ownWork: true, shown: true, image: TILE, createdAt: new Date(2026, 10, 20 - i) }])),
  'portfolio/hidden': { title: 'Hidden cake', occasion: 'Birthday', pounds: 1, shown: false, ownWork: false, image: TILE },
  'products/donut': { name: 'Pink Glazed Donut', category: 'Donuts', price: 180, stock: 0, image: 'pink_donut' },
};
// Test accounts of the emulator only
export const ACCOUNTS = ['owner', 'staff', 'customer'].map((uid) => ({ uid, email: DOCS[`users/${uid}`].email, password: 'pass1234' }));

export const createAccount = async ({ uid, email, password }) => {
  const response = await fetch(`http://127.0.0.1:${PORTS.auth}/identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts`, {
    method: 'POST',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, // the emulator's own admin word
    body: JSON.stringify({ localId: uid, email, password }),
  });
  if (!response.ok) throw new Error(`Could not create ${email}: ${await response.text()}`);
};

export const addDocs = async (docs) => {
  if (!projectId.startsWith('demo-')) throw new Error('Example data may only go into a demo project.');
  const env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: PORTS.firestore } });
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await Promise.all(Object.entries(docs).map(([path, data]) => setDoc(doc(db, path), data)));
  });
  await env.cleanup();
};

export const fillEmulator = async () => {
  const docs = Object.entries({ ...DOCS, ...EXAMPLE_SHOP }).filter(([path]) => !path.startsWith('visitCounts/')); // counted for real here
  await addDocs(Object.fromEntries(docs));
  await Promise.all(ACCOUNTS.map(createAccount));
};
