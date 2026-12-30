// Rehearses tools/catalog/fix.js in the emulator (npm run db) with a copy of the public menu of
// the sample website: apply, undo, compare, apply again. Changes nothing online.
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { deleteApp, getApps, initializeApp } from 'firebase/app';
import { collection, connectFirestoreEmulator, getDocs, getFirestore } from 'firebase/firestore/lite';
import { chooseProject, PORTS } from '../../src/firebase/environments.js';
import { addDocs } from './data.js';

const NAMES = ['products', 'categories', 'quick_actions'];
const read = async (db) => Object.fromEntries((await Promise.all(NAMES.map(async (name) => (await getDocs(collection(db, name))).docs.map((item) => [`${name}/${item.id}`, Object.fromEntries(Object.entries(item.data()).map(([key, value]) => [key, value?.toDate?.() ?? value]))])))).flat());
const sample = await read(getFirestore(initializeApp(chooseProject('staging'), 'sample')));
const local = getFirestore(initializeApp(chooseProject('local'), 'local'));
connectFirestoreEmulator(local, '127.0.0.1', PORTS.firestore);
await addDocs(sample);
const run = (...args) => execFileSync('node', ['tools/catalog/fix.js', ...args], { encoding: 'utf8' });
const text = (menu) => JSON.stringify(Object.entries(menu).sort().map(([path, data]) => [path, Object.entries(data).sort()]));

// The menu, then type and occasions, then our own cakes. A step that is done online already changes nothing here.
for (const step of ['', 'occasions', 'photos']) {
  const words = step ? [step] : [];
  const before = await read(local);
  const file = /Backup: (\S+)/.exec(run('apply', 'local', ...words))?.[1];
  const after = await read(local);
  if (file) {
    assert.notEqual(text(after), text(before));
    for (const path of Object.keys(before)) for (const key of ['price', 'discount']) assert.deepEqual(after[path][key], before[path][key], path);
    const back = run('undo', 'local', file);
    if (step === 'photos') assert.equal(back.match(/removed again/g).length, 11);
    assert.equal(text(await read(local)), text(before));
    run('apply', 'local', ...words);
  }
  console.log(`${step || 'menu'}: ${file ? 'undo gives exactly the menu before back' : 'nothing to change'}; now ${run('plan', 'local', ...words).trim().split('\n').pop()}`);
}
await Promise.all(getApps().map((app) => deleteApp(app)));
