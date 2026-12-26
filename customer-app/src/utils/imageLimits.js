// How small a photo has to be, for the app and the website
export const MAX_IMAGE_CHARS = 250000; // about 250 KB of document space
export const IMAGE_TOO_LARGE = 'This photo is too large. Please choose a smaller one.';

export const ATTEMPTS = [
  { width: 1000, compress: 0.6 },
  { width: 800, compress: 0.5 },
  { width: 600, compress: 0.4 },
  { width: 400, compress: 0.3 },
];
