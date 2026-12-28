// Fills the online test project with invented accounts and an invented menu: npm run staging:fill
// Can be repeated: accounts stay, the menu goes back to the values below. It signs in like
// anybody else, so the security rules apply. The first time the owner needs the role "owner",
// which only the Firebase console can give: the script says so and stops.
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { initializeApp } from 'firebase/app';
import { createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc, getFirestore, serverTimestamp, setDoc, terminate, updateDoc, writeBatch } from 'firebase/firestore';
import { chooseProject } from '../../src/firebase/environments.js';

const config = chooseProject('staging');
if (config.projectId !== 'alizay-baking-staging') throw new Error('Example data may only go into alizay-baking-staging.');

// Passwords are made here and stay in this file, which git ignores
const FILE = new URL('../../staging-accounts.local', import.meta.url);
const PEOPLE = { owner: 'Test Owner', staff: 'Test Staff', customer: 'Test Customer' };
const PHONE = '03000000000'; // nobody's number

// Saved as text inside the document, the way the admin panel saves photos
const photo = (name) => `data:image/png;base64,${fs.readFileSync(new URL(`../../customer-app/assets/categories/${name}.png`, import.meta.url), 'base64')}`;

const MENU = {
  'settings/global': {
    // The bakery's own public details: the sample website shows them (the owner asked, 28 Dec 2026).
    // The address is missing until the owner gives it.
    storeName: 'Alizay Baking', email: 'aleezaybaking@gmail.com', phone: '03061919029', whatsapp: '03336861680',
    openTime: '09:00', closeTime: '21:00', deliveryAreas: 'Test Area One\nTest Area Two',
    customPricingTiers: [{ id: 'a', name: 'Standard sponge and cream', price: 1200 }, { id: 'b', name: 'Fondant art', price: 2000 }],
  },
  'categories/birthday': { name: 'Birthday Cakes', emoji: '🎂', status: 'Active', image: photo('chocolate_cake') },
  'categories/wedding': { name: 'Wedding Cakes', emoji: '💍', status: 'Active', image: photo('pink_wedding_cake') },
  'categories/cookies': { name: 'Cookies', emoji: '🍪', status: 'Active', image: photo('cookies') },
  'categories/donuts': { name: 'Donuts', emoji: '🍩', status: 'Active' },
  'products/chocolate': { name: 'Test Chocolate Cake', category: 'Birthday Cakes', price: 1800, discount: 10, stock: 50, isAvailable: true, featured: true, isFeatured: true, image: photo('chocolate_cake'), description: 'Example product with a discount.', occasion: 'Birthday' },
  'products/royal': { name: 'Test Wedding Cake', category: 'Wedding Cakes', price: 2500, discount: 0, stock: 50, isAvailable: true, featured: true, isFeatured: true, image: photo('pink_wedding_cake'), description: 'Example product for a large order.' },
  'products/cookie': { name: 'Test Choco Cookie', category: 'Cookies', price: 200, discount: 0, stock: 100, isAvailable: true, image: photo('cookies'), description: 'Example product at a price per piece.' },
  'products/donut': { name: 'Test Pink Donut (sold out)', category: 'Donuts', price: 180, discount: 0, stock: 0, isAvailable: false, description: 'Example of a sold out product without a photo.' },
  'quick_actions/birthday': { label: 'Birthday', emoji: '🎉', category: 'Birthday Cakes', status: 'Active' },
  'inventory/flour': { item: 'Flour (test)', quantity: '5 kg', threshold: '10 kg' },
};

const app = initializeApp(config);
const auth = getAuth(app);
const db = getFirestore(app);

const accounts = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
for (const who of Object.keys(PEOPLE)) accounts[who] ??= { email: `${who}@example.test`, password: randomBytes(12).toString('base64url') };
fs.writeFileSync(FILE, `${JSON.stringify(accounts, null, 2)}\n`);

const signIn = async ({ email, password }) => (await signInWithEmailAndPassword(auth, email, password)
  .catch((error) => {
    if (!['auth/user-not-found', 'auth/invalid-credential'].includes(error.code)) throw error;
    return createUserWithEmailAndPassword(auth, email, password);
  })).user.uid;

const uids = {};
for (const [who, name] of Object.entries(PEOPLE)) {
  uids[who] = await signIn(accounts[who]);
  const profile = doc(db, 'users', uids[who]);
  if (!(await getDoc(profile)).exists()) {
    await setDoc(profile, { uid: uids[who], name, email: accounts[who].email, phone: PHONE, address: '', isBlocked: false, createdAt: serverTimestamp() });
    console.log(`Account made: ${accounts[who].email}`);
  }
}

await signIn(accounts.owner);
if ((await getDoc(doc(db, 'users', uids.owner))).data().role !== 'owner') {
  console.log(`\nNow open the Firebase console of ${config.projectId}, Firestore > users > ${uids.owner},\nadd the field role = owner (string), and run this again.`);
} else {
  await updateDoc(doc(db, 'users', uids.staff), { role: 'staff', accessChangedBy: uids.owner, accessChangedAt: serverTimestamp() });
  const batch = writeBatch(db);
  for (const [path, data] of Object.entries(MENU)) batch.set(doc(db, path), data);
  await batch.commit();
  console.log(`Menu written: ${Object.keys(MENU).length} documents. Emails and passwords: staging-accounts.local`);
}
await terminate(db);
process.exit(0);
