// Photos are saved inside Firestore documents, which may not exceed 1 MB.
// Every photo is therefore resized to a small JPEG before it is used.

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { ATTEMPTS, IMAGE_TOO_LARGE, MAX_IMAGE_CHARS } from './imageLimits';

export { IMAGE_TOO_LARGE, MAX_IMAGE_CHARS };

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
