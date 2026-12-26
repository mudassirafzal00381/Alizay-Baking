// Photos are still saved as text inside the documents (docs/PICTURES.md). This turns
// one back into a picture, so that pages stay small and phones can keep the photo.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getDocument } from './firestore.js';

const COLLECTIONS = ['products', 'categories', 'homeSliders'];
const PICTURE = /^data:(image\/(?:png|jpeg|webp|gif|avif));base64,([A-Za-z0-9+/=\s]+)$/; // no SVG: it can contain code
const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'];
const MAX_BYTES = 8000000;
// Only our own file storage: the server must not fetch any address that is typed in somewhere
const STORAGE = /^https:\/\/(firebasestorage\.googleapis\.com|storage\.googleapis\.com|[\w-]+\.firebasestorage\.app)\//;

// The pictures that are part of the app; products can name one of these
const ASSETS = path.join(process.cwd(), /website$/.test(process.cwd()) ? '..' : '.', 'customer-app/assets');
const BUILT_IN = {
  products: ['chocolate_truffle', 'rose_velvet_cupcake', 'pink_donut', 'royal_wedding_cake'],
  categories: ['pink_wedding_cake', 'tasty_brownie', 'anniversary_cake', 'baby_cake', 'chocolate_cake', 'red_velvet_cake', 'vanilla_cake', 'custom_cake', 'cookies'],
};
const asset = async (file) => ({ type: 'image/png', body: await readFile(path.join(ASSETS, file)) });
// The logo with space around it, so that no page cuts it off
const NO_PHOTO = '../../website/assets/no-photo.png';

const download = async (address) => {
  const response = await fetch(address, { signal: AbortSignal.timeout(10000), redirect: 'error', cache: 'no-store' });
  const type = String(response.headers.get('content-type')).split(';')[0];
  if (!response.ok || !TYPES.includes(type)) throw new Error(`No picture at ${address}`);
  const body = Buffer.from(await response.arrayBuffer());
  if (body.length > MAX_BYTES) throw new Error(`The picture at ${address} is too large`);
  return { type, body };
};

// null when there is no such product; the logo when it has no photo yet
export const loadPhoto = async (collection, id) => {
  if (!COLLECTIONS.includes(collection) || !/^[\w-]{1,128}$/.test(id)) return null;
  const found = await getDocument(`${collection}/${id}`, ['image']);
  if (!found) return null;
  const image = typeof found.image === 'string' ? found.image : '';
  const saved = PICTURE.exec(image.replace('image/jpg;', 'image/jpeg;'));
  if (saved) return { type: saved[1], body: Buffer.from(saved[2], 'base64') };
  if (STORAGE.test(image)) return download(image);
  const name = image.length < 300 && BUILT_IN[collection]?.find((item) => image.includes(item));
  return asset(name ? `${collection}/${name}.png` : NO_PHOTO);
};
