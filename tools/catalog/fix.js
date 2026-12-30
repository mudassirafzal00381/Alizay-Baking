// Corrects the saved menu, with a backup and a way back. Prices are never changed.
//   npm run catalog -- plan staging                 shows what would change; writes nothing
//   npm run catalog -- apply staging                saves a backup file, then changes
//   ("local" instead of "staging" is a rehearsal in the emulator of npm run db)
//   npm run catalog -- undo staging <backup file>   puts the old values back
//   npm run catalog -- plan staging contact         the same for phone, WhatsApp, email, address and links
//   npm run catalog -- plan staging occasions       the same for type, occasions and flavours
//   npm run catalog -- plan staging photos          our own cakes: the portfolio and three products
// "production" is the real bakery: it asks for the owner's email and password in this window and
// for the project name. Nothing you type is saved or shown.
import fs from 'node:fs';
import readline from 'node:readline';
import { pathToFileURL } from 'node:url';
import { deleteApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { collection, connectFirestoreEmulator, deleteField, doc, getDoc, deleteDoc, getDocs, getFirestore, setDoc, updateDoc } from 'firebase/firestore/lite';
import { chooseProject, PORTS } from '../../src/firebase/environments.js';
import { CONTACT_RULES } from './contact.js';
import { GROUP_RULES, newOccasions } from './occasions.js';
import { newWorks, PHOTO_RULES } from './works.js';
import { NOT_OURS, fingerprint, RULES } from './changes.js';

const NOT_SAVED = { notSaved: true }; // JSON has no "undefined"

// One entry for every document that has to change: { path, name, before, after }
// `isNew`: the document does not exist yet, and going back deletes it.
export const makePlan = (menu, rules = RULES, added = () => []) => [...Object.entries(rules).flatMap(([name, rule]) => (menu[name] || []).flatMap(({ id, ...item }) => {
  const after = rule(item, id);
  if ('price' in after || 'discount' in after) throw new Error('This tool must never change a price.');
  if (Object.keys(after).length === 0) return [];
  return [{ path: `${name}/${id}`, name: item.name || item.label || id, before: Object.fromEntries(Object.keys(after).map((key) => [key, item[key] === undefined ? NOT_SAVED : item[key]])), after }];
})), ...added(menu).map(({ path, data }) => ({ path, name: data.label || data.name || data.title, before: Object.fromEntries(Object.keys(data).map((key) => [key, NOT_SAVED])), after: data, isNew: true }))];

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
// The old values of the fields that nobody has changed since; `skipped` are the others
export const undoFields = ({ before, after }, now) => {
  const mine = Object.keys(after).filter((key) => same(now[key], after[key]));
  return { back: Object.fromEntries(mine.map((key) => [key, before[key]])), skipped: Object.keys(after).filter((key) => !mine.includes(key)) };
};
export const isMissing = (value) => value?.notSaved === true;

// A document that was added goes again, unless the bakery has worked with it since
export const canDelete = ({ isNew, after }, now) => isNew === true && Object.keys(now).length === Object.keys(after).length && Object.keys(after).every((key) => same(now[key], after[key]));

const short = (value) => (isMissing(value) ? '(nothing)' : typeof value === 'string' && value.length > 90 ? `${/^data:/.test(value) ? `photo ${fingerprint(value)}` : `${value.slice(0, 90)}...`}` : JSON.stringify(value));

const ask = (question, hidden = false) => new Promise((resolve) => {
  const io = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  io.question(question, (answer) => { io.close(); if (hidden) process.stdout.write('\n'); resolve(answer.trim()); });
  if (hidden) io._writeToOutput = () => {}; // nothing of a password on the screen
});

const run = async ([action, target, file]) => {
  const [rules, added] = action === 'undo' || !file ? [RULES] : { contact: [CONTACT_RULES], occasions: [GROUP_RULES, newOccasions], photos: [PHOTO_RULES, newWorks] }[file] || [];
  if (!rules) throw new Error(`"${file}" is not known. Use contact, occasions, photos or nothing.`);
  if (!['plan', 'apply', 'undo'].includes(action) || !['staging', 'production', 'local'].includes(target)) throw new Error('Use: npm run catalog -- plan|apply|undo staging|production [backup file]');
  const project = chooseProject(target);
  const app = initializeApp(project, 'catalog');
  const db = getFirestore(app);
  if (target === 'local') { // a rehearsal: npm run db
    connectFirestoreEmulator(db, '127.0.0.1', PORTS.firestore);
    connectAuthEmulator(getAuth(app), `http://127.0.0.1:${PORTS.auth}`, { disableWarnings: true });
  }
  const signIn = async () => {
    const owner = target === 'staging' ? JSON.parse(fs.readFileSync(new URL('../../staging-accounts.local', import.meta.url), 'utf8')).owner
      : target === 'local' ? (await import('../../tests/local/data.js')).ACCOUNTS[0] : null;
    if (!owner && await ask(`This changes the real bakery. Type ${project.projectId} to go on: `) !== project.projectId) throw new Error('Stopped. Nothing was changed.');
    await signInWithEmailAndPassword(getAuth(app), owner?.email || await ask('Email of the owner: '), owner?.password || await ask('Password (not shown): ', true));
  };

  if (action === 'undo') {
    const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (backup.project !== project.projectId) throw new Error(`This backup belongs to ${backup.project}.`);
    await signIn();
    for (const change of backup.changes) {
      const ref = doc(db, change.path);
      const now = await getDoc(ref);
      if (!now.exists()) { console.log(`${change.path}: is gone, left alone`); continue; }
      if (change.isNew) {
        const mine = canDelete(change, now.data());
        if (mine) await deleteDoc(ref);
        console.log(`${change.path}: ${mine ? 'removed again' : 'changed by the bakery since and left alone'}`);
        continue;
      }
      const { back, skipped } = undoFields(change, now.data());
      if (Object.keys(back).length > 0) await updateDoc(ref, Object.fromEntries(Object.entries(back).map(([key, value]) => [key, isMissing(value) ? deleteField() : value])));
      console.log(`${change.path}: ${Object.keys(back).length} back${skipped.length ? `, changed by the bakery since and left alone: ${skipped.join(', ')}` : ''}`);
    }
    return;
  }

  if (rules.portfolio) await signIn(); // hidden cakes can be read by the owner only
  const menu = Object.fromEntries(await Promise.all(Object.keys(rules).map(async (name) => [name, (await getDocs(collection(db, name))).docs.map((item) => ({ ...item.data(), id: item.id }))])));
  if (Object.values(menu)[0].length === 0) throw new Error('No documents were found. Nothing was changed.');
  const changes = makePlan(menu, rules, added);
  for (const { path, name, before, after, isNew } of changes) {
    console.log(`\n${name} (${path})${isNew ? ' NEW' : ''}`);
    for (const key of Object.keys(after)) console.log(`  ${key}: ${short(before[key])} -> ${short(after[key])}${key === 'image' && NOT_OURS[fingerprint(before.image)] ? `   ${NOT_OURS[fingerprint(before.image)]}` : ''}`);
  }
  console.log(`\n${project.projectId}: ${Object.values(menu)[0].length} ${Object.keys(menu)[0]} read, ${changes.length} documents to change.`);
  if (action === 'plan' || changes.length === 0) return;

  if (!rules.portfolio) await signIn();
  fs.mkdirSync('backups', { recursive: true });
  const saved = `backups/${project.projectId}-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
  fs.writeFileSync(saved, JSON.stringify({ project: project.projectId, madeAt: new Date().toISOString(), changes, menu }));
  if (JSON.parse(fs.readFileSync(saved, 'utf8')).changes.length !== changes.length) throw new Error('The backup could not be read again. Nothing was changed.');
  console.log(`Backup: ${saved}\nTo go back: npm run catalog -- undo ${target} ${saved}`);
  for (const { path, after, isNew } of changes) await (isNew ? setDoc : updateDoc)(doc(db, path), after);
  console.log(`${changes.length} documents changed.`);
};

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  // No process.exit: right after a download it can crash Node on Windows
  try { await run(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
  await Promise.all(getApps().map((app) => deleteApp(app)));
}
