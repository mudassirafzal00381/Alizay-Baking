'use client';
import { ATTEMPTS, IMAGE_TOO_LARGE, MAX_IMAGE_CHARS } from '../../../../customer-app/src/utils/imageLimits.js';

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_FILE_MB = 10;
const WRONG_TYPE = 'This file cannot be used. Please choose a JPG, PNG or WebP picture.';

// A file can carry any name, so its first bytes are looked at too
const STARTS = [/^ffd8ff/, /^89504e47/, /^52494646.{8}57454250/];
const isPicture = async (file) => {
  const start = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve([...new Uint8Array(reader.result)].map((byte) => byte.toString(16).padStart(2, '0')).join(''));
    reader.onerror = () => reject(new Error(WRONG_TYPE));
    reader.readAsArrayBuffer(file.slice(0, 12));
  });
  return STARTS.some((known) => known.test(start));
};

const open = (address) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('This photo could not be read. Please choose a JPG or PNG picture.'));
  image.src = address;
});

// Makes a small JPEG, with the same limits as the app. Drawing it again also removes the
// place where the photo was taken. `onProgress` gets 0 to 100.
export const preparePhoto = async (file, onProgress = () => {}) => {
  if (!PHOTO_TYPES.includes(file.type)) throw new Error(WRONG_TYPE);
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error(`This picture is larger than ${MAX_FILE_MB} MB. Please choose a smaller one.`);
  if (!await isPicture(file)) throw new Error(WRONG_TYPE);
  onProgress(25);
  const address = URL.createObjectURL(file);
  try {
    const image = await open(address);
    onProgress(60);
    for (const [tries, { width, compress }] of ATTEMPTS.entries()) {
      if (tries > 0) { onProgress(60 + 10 * tries); await new Promise((resolve) => { setTimeout(resolve); }); } // lets the page show it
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
