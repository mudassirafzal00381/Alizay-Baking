'use client';
import PhotoField from './PhotoField';

export const MOST_PHOTOS = 3;
// `onChange` gets a function: two pictures can be getting ready at the same time.
// Up to three pictures of designs the customer likes. A new empty place appears after each one.
const CakePhotos = ({ photos, onChange }) => Array.from({ length: Math.min(MOST_PHOTOS, photos.length + 1) }, (_, i) => (
  <PhotoField key={i} label={i === 0 ? 'Picture of a design you like' : 'One more picture'} sentWith="request" value={photos[i] || null}
    onChange={(photo) => onChange((now) => (photo ? Object.assign([...now], { [i]: photo }).filter(Boolean) : now.filter((_photo, at) => at !== i)))} />
));
export default CakePhotos;
