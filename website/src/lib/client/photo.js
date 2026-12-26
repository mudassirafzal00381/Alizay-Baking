'use client';
import { ATTEMPTS, IMAGE_TOO_LARGE, MAX_IMAGE_CHARS } from '../../../../customer-app/src/utils/imageLimits.js';

const open = (address) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('This photo could not be read. Please choose a JPG or PNG picture.'));
  image.src = address;
});

// Makes a small JPEG, with the same limits as the app. Drawing it again also removes the
// place where the photo was taken.
export const preparePhoto = async (file) => {
  const address = URL.createObjectURL(file);
  try {
    const image = await open(address);
    for (const { width, compress } of ATTEMPTS) {
      const scale = Math.min(1, width / image.naturalWidth);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const paper = canvas.getContext('2d');
      paper.fillStyle = '#fff'; // see-through pictures would become black
      paper.fillRect(0, 0, canvas.width, canvas.height);
      paper.drawImage(image, 0, 0, canvas.width, canvas.height);
      const text = canvas.toDataURL('image/jpeg', compress);
      if (text.startsWith('data:image/jpeg') && text.length <= MAX_IMAGE_CHARS) return text;
    }
    throw new Error(IMAGE_TOO_LARGE);
  } finally {
    URL.revokeObjectURL(address);
  }
};
