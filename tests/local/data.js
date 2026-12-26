// Fills the emulator on this computer with example accounts and data.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { PORTS, PROJECTS } from '../../src/firebase/environments.js';
import { DOCS } from '../e2e/seed.js';

const projectId = PROJECTS.local.projectId;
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
  await addDocs(DOCS);
  await Promise.all(ACCOUNTS.map(createAccount));
};
