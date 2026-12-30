// Our own cakes: photos from the bakery's Instagram page (@alizay_baking), 31 December 2026.
// Only background, light and sharpness were changed; shape, colours and writing are as baked.
// Where the name of a customer stood on the board, the board was left out.
// Weight, flavour and price are not known and therefore not entered: the website does not show them.
import fs from 'node:fs';

const photo = (file) => `data:image/jpeg;base64,${fs.readFileSync(new URL(`photos/${file}.jpg`, import.meta.url)).toString('base64')}`;

// [file, name, occasion]: the first three stand at the top of the website
export const WORKS = [
  ['roses', 'Birthday cake with fresh roses', 'Birthday'],
  ['bears', 'First birthday cake with three bears', 'Birthday'],
  ['mehndi', 'Mehndi cake with dholki and flower garland', 'Wedding'],
  ['anniversary', 'Anniversary cake with couple and roses', 'Anniversary'],
  ['ribbon-heart', 'Heart cake with red ribbons', 'Birthday'],
  ['red-velvet', 'White cake with red brush strokes', 'Birthday'],
  ['silver-jubilee', 'Two hearts for a 25th wedding anniversary', 'Anniversary'],
  ['bestie', 'Pink cake with little bows', 'Birthday'],
  ['doctor', 'Stethoscope cake for a future doctor', 'Birthday'],
  ['my-love', 'White heart with red hearts', 'Birthday'],
  ['blue', 'Blue cake with a sugar figure and small hearts', 'Birthday'],
];

const FIRST = Date.UTC(2026, 11, 31, 12);
const path = (file) => `portfolio/instagram-${file}`;
export const newWorks = (menu) => WORKS
  .map(([file, title, occasion], i) => ({ file, data: { title, occasion, flavour: '', pounds: 0, serves: 0, price: 0, tiers: 0, atEvent: false, ownWork: true, shown: true, createdAt: new Date(FIRST - i * 60000).toISOString() } }))
  .filter(({ file }) => !(menu.portfolio || []).some(({ id }) => path(file) === `portfolio/${id}`))
  .map(({ file, data }) => ({ path: path(file), data: { ...data, image: photo(file) } }));

// Three products whose words are exactly what the photo shows. All others keep what they have.
export const PRODUCT_PHOTOS = {
  RR6dRH1eSRmcmWRDOY9l: ['Teddy Bear Cake', 'bears', 'Cake in pastel colours with three bears, balloons and the number 1 on top'],
  Y3yYuuqNlFL96FNAapUq: ['Vintage Heart Cake', 'ribbon-heart', 'White heart-shaped cake with piped cream borders, small red hearts and red ribbon bows'],
  '6GA6hyW4FMMqnrF5qRZ1': ['Romantic Heart Cake', 'my-love', 'White heart-shaped cake with small red hearts and the words "HBD my love"'],
};
const productPhoto = (item, id) => {
  const [name, file, photoAlt] = PRODUCT_PHOTOS[id] || [];
  if (!name || item.name !== name) return {}; // renamed since then: perhaps another cake
  const image = photo(file);
  return item.image === image ? {} : { image, hasPhoto: true, photoAlt, ownWork: true };
};
export const PHOTO_RULES = { products: productPhoto, portfolio: () => ({}) };
