import { collection, doc, getDoc, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { db } from '../firebase/config';
import { occasionsOf, sameName, uniqueNames } from '../../customer-app/src/utils/occasions.js';

const BATCH_SIZE = 400; // Firestore allows 500 changes at a time

// Builder questions are stored under the category name. The customer app looks
// for the same ID: "/" is not allowed in a document ID.
export const builderConfigId = (categoryName) =>
  String(categoryName || '').trim().toLowerCase().replace(/\//g, '-');

// Products and occasions point to a category by its name, so they have to be
// changed too when that name changes. The same goes for occasions of products.
const renameIn = async (collectionName, field, oldName, newName) => {
  const snapshot = await getDocs(query(collection(db, collectionName), where(field, '==', oldName)));
  for (let i = 0; i < snapshot.docs.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    snapshot.docs.slice(i, i + BATCH_SIZE).forEach(item => batch.update(doc(db, collectionName, item.id), { [field]: newName }));
    await batch.commit();
  }
};

export const renameCategoryReferences = async (oldName, newName) => {
  await renameIn('products', 'category', oldName, newName);
  await renameIn('quick_actions', 'category', oldName, newName);

  const oldId = builderConfigId(oldName);
  const newId = builderConfigId(newName);
  if (!oldId || oldId === newId) return;
  const config = await getDoc(doc(db, 'builderConfig', oldId));
  if (!config.exists()) return;
  const batch = writeBatch(db);
  batch.set(doc(db, 'builderConfig', newId), { ...config.data(), categoryName: newName });
  batch.delete(doc(db, 'builderConfig', oldId));
  await batch.commit();
};

// A product can have several occasions; older products have one as text
export const renameOccasionReferences = async (oldName, newName) => {
  const snapshot = await getDocs(collection(db, 'products'));
  const found = snapshot.docs.filter((item) => occasionsOf(item.data()).some((name) => sameName(name, oldName)));
  for (let i = 0; i < found.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    found.slice(i, i + BATCH_SIZE).forEach((item) => {
      const { occasion, occasions } = item.data();
      const swap = (name) => (sameName(name, oldName) ? newName : name);
      batch.update(doc(db, 'products', item.id), { ...(occasion ? { occasion: swap(occasion) } : {}), ...(Array.isArray(occasions) ? { occasions: uniqueNames(occasions.map(swap)) } : {}) });
    });
    await batch.commit();
  }
};
