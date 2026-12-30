// Copies the bakery's public menu (products and categories) to the online test project:
// npm run staging:menu
// The real bakery is only read, without signing in, like any visitor. Nothing about customers
// is touched. Products that are not in the real menu disappear from the test project.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { collection, deleteDoc, doc, getDocs, getFirestore, setDoc } from 'firebase/firestore/lite';
import totals from '../../functions/orderTotals.js'; // the server's own rules
import { productChanges, RULES } from '../catalog/changes.js';
import { chooseProject } from '../../src/firebase/environments.js';

// Stars only come from real reviews, so stored numbers are left behind. Names, units and photos
// get the corrections of tools/catalog, or a new copy would bring the old mistakes back.
// Cakes are sold by the pound, but the real menu has the price of the whole two pound cake at
// those that cost 2,800 (the owner, 28 Dec 2026). When the real menu is corrected, this does nothing.
const TWO_POUNDS = 2800;
const halvePrice = (item) => (totals.isCake(item.category) && Number(item.price) === TWO_POUNDS
    ? { price: TWO_POUNDS / 2, description: String(item.description || '').replace(/\s*\(2 pounds?\)/i, '') } : {});
export const cleanCopy = ({ rating, reviewCount, ...item }) => {
  const copy = { ...item, ...halvePrice(item) };
  return { ...copy, ...productChanges(copy) };
};

const copyMenu = async () => {
  const target = chooseProject('staging');
  if (target.projectId !== 'alizay-baking-staging') throw new Error('The copy may only go into alizay-baking-staging.');
  const real = getFirestore(initializeApp(chooseProject('production'), 'only-read'));
  const app = initializeApp(target, 'copy');
  const { owner } = JSON.parse(fs.readFileSync(new URL('../../staging-accounts.local', import.meta.url), 'utf8'));
  await signInWithEmailAndPassword(getAuth(app), owner.email, owner.password);
  const copy = getFirestore(app);
  for (const name of ['categories', 'products']) {
    const wanted = (await getDocs(collection(real, name))).docs;
    if (wanted.length === 0) throw new Error(`The real "${name}" are empty or could not be read. Nothing was changed.`);
    for (const item of wanted) await setDoc(doc(copy, name, item.id), name === 'products' ? cleanCopy(item.data()) : { ...item.data(), ...RULES[name](item.data()) }); // one by one: photos are large
    const ids = new Set(wanted.map(({ id }) => id));
    const old = (await getDocs(collection(copy, name))).docs.filter(({ id }) => !ids.has(id));
    for (const item of old) await deleteDoc(item.ref);
    console.log(`${name}: ${wanted.length} copied, ${old.length} old ones removed`);
  }
};

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  await copyMenu();
  process.exit(0);
}
