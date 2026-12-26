// Photos are saved inside Firestore documents, which may not exceed 1 MB.
// Every photo is therefore resized to a small JPEG before it is used.

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export const MAX_IMAGE_CHARS = 250000; // about 250 KB of document space
export const IMAGE_TOO_LARGE = 'This photo is too large. Please choose a smaller one.';

const ATTEMPTS = [
  { width: 1000, compress: 0.6 },
  { width: 800, compress: 0.5 },
  { width: 600, compress: 0.4 },
  { width: 400, compress: 0.3 },
];

const render = async (uri, { width, compress }) => {
  const image = await ImageManipulator.manipulate(uri).resize({ width }).renderAsync();
  const result = await image.saveAsync({ compress, format: SaveFormat.JPEG, base64: true });
  return `data:image/jpeg;base64,${String(result.base64 || '').replace(/^data:[^,]*,/, '')}`;
};

// Returns a data URL that is safe to save, or throws a message fit for the customer
export const prepareImage = async (uri) => {
  if (!uri) throw new Error('Could not read this photo. Please choose another one.');
  for (const attempt of ATTEMPTS) {
    const dataUrl = await render(uri, attempt);
    if (dataUrl.length <= MAX_IMAGE_CHARS) return dataUrl;
  }
  throw new Error(IMAGE_TOO_LARGE);
};
