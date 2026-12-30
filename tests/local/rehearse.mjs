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

const before = await read(local);
const file = /Backup: (\S+)/.exec(run('apply', 'local'))[1];
const after = await read(local);
assert.notEqual(text(after), text(before));
for (const path of Object.keys(before)) for (const key of ['price', 'discount']) assert.deepEqual(after[path][key], before[path][key], path);
run('undo', 'local', file);
assert.equal(text(await read(local)), text(before));
console.log('undo gives exactly the old menu back');
run('apply', 'local');
// Phase 4: type, occasions and flavours
const phase1 = await read(local);
const second = /Backup: (\S+)/.exec(run('apply', 'local', 'occasions'))[1];
for (const [path, data] of Object.entries(await read(local))) if (phase1[path]) assert.deepEqual([data.price, data.discount], [phase1[path].price, phase1[path].discount], path);
run('undo', 'local', second);
assert.equal(text(await read(local)), text(phase1));
console.log('undo of the occasions gives exactly the menu before back');
run('apply', 'local', 'occasions');
console.log(run('plan', 'local', 'occasions').trim().split('\n').pop());
console.log(run('plan', 'local').trim().split('\n').pop());
await Promise.all(getApps().map((app) => deleteApp(app)));
