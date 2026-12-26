// Photos are still saved as text inside the documents (docs/PICTURES.md). This turns
// one back into a picture, so that pages stay small and phones can keep the photo.
import { getDocument } from './firestore.js';

const COLLECTIONS = ['products', 'categories', 'homeSliders'];
const PICTURE = /^data:(image\/(?:png|jpeg|webp|gif|avif));base64,([A-Za-z0-9+/=\s]+)$/; // no SVG: it can contain code

export const loadPhoto = async (collection, id) => {
  if (!COLLECTIONS.includes(collection) || !/^[\w-]{1,128}$/.test(id)) return null;
  const image = (await getDocument(`${collection}/${id}`, ['image']))?.image;
  const saved = PICTURE.exec(typeof image === 'string' ? image.replace('image/jpg;', 'image/jpeg;') : '');
  if (saved) return { type: saved[1], body: Buffer.from(saved[2], 'base64') };
  return null;
};
