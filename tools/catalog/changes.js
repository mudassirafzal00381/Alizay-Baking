// Phase 1 of the website plan: what is corrected in the saved menu. Prices are never touched.
// A photo is recognised by the start of its SHA-256, so a new photo of the bakery stays as it is.
import { createHash } from 'node:crypto';
import totals from '../../functions/orderTotals.js'; // the server's own rules

export const fingerprint = (image) => createHash('sha256').update(String(image || '')).digest('hex').slice(0, 12);

// Shows another bakery or a watermark, or was made by a computer
export const NOT_OURS = {
  '71cf809dc21a': 'Teddy Bear Cake: ribbon "Bakes \'n\' Cakes"',
  'c63b436549d7': 'Good Luck Cake: board "SEOULITE\'S"',
  '8c4e85ef2284': 'Oreo Cookies: watermark "LOVEFROMTHEOVEN"',
  '0ba42426e01d': 'Floral Graduation Cake: logo "Amna"',
  'cad106c4173c': 'Bento Anniversary Cake: name of another maker pressed into the box',
  'cec4c02b4762': 'Gold Dust Pink Glazed Donuts: computer picture with the sign "Sweet Blossom Bakery"',
  'e4a3423473b6': 'Gourmet Rose Velvet Cupcakes: computer picture',
  'd0bc739179b9': 'Rose & Gold Tiered Wedding Cake: computer picture',
};

// What the other photos show, for customers who cannot see them and for Google
const SHOWS = {
  '383cc74d0088': 'Box of donuts rolled in Lotus Biscoff crumbs, each with a filled centre and a biscuit on top',
  '33b6bd3c3266': 'White heart-shaped cake with small red hearts and the words "I love you"',
  'f742adbd4c63': 'Square brownie with a cream layer full of Oreo pieces and an Oreo on top',
  '0d344d4dfb4d': 'Three peanut butter cookies stacked on a blue plate',
  'd621e88c1b52': 'Chocolate chip cookies on a white plate',
  'f62a8fc4d7e1': 'Cupcakes with green and lilac cream swirls on a blue tray',
  '7d6236274dbc': 'Pink cake with a drawn figure in a graduation cap and the word "Congratulations"',
  '19ae5bf4851e': 'Pile of glazed donuts',
  '220a73fc59a6': 'Cream cake with piped borders, a small graduation cap and a "Congrats" plaque',
  '912ecf2ceb57': 'Red velvet cookies with white and dark chocolate chips on a rack',
  '7e6eb80170b2': 'Slices of vanilla cake with white frosting on small plates',
  'c78e01bbac58': 'Round cake with chocolate cream and chocolate pieces on a white stand',
  '3f06195696fb': 'Vanilla cupcakes with white cream and coloured sprinkles',
  '140b4d101ce5': 'White cake in an open box, with a Kaaba and a green dome on top and a dark mosque outline on the side',
  '41822d0db927': 'Heart-shaped cake with vintage piping in pink, cream and green',
  '55b2b4ae7693': 'Dark chocolate cake with cherries on top and a "Happy Birthday" topper',
  'eece30a44076': 'Round dark chocolate cake with chocolate curls on top',
  '4f2196d2d64f': 'Brownie cut open, with a soft Nutella layer inside',
  'a79125e27e1b': 'White piped cake with black ribbon bows',
  '754761e50a2c': 'White cake with small painted flowers and a ribbon, on a cake stand',
  'e05407a7128a': 'White and purple marbled cake with fresh flowers and macarons',
  '0ed6a7ba5e2e': 'Round donut filled with Nutella, with Nutella and pistachio pieces on top',
  '1d9b74c2aa19': 'Cupcakes with cream swirls and caramel on a wooden board',
  '1024d1d458f6': 'Vanilla cake with pink cream, coloured sprinkles and birthday candles',
  '16e3ccead394': 'White cake with pink and blue icing drips and two pairs of baby shoes on top',
  '51b9d4d4e877': 'Black and white cake with a Kaaba on top, golden balls and Arabic writing',
  'a2a66d0b38b9': 'Brown cake with a graduation cap, a rolled diploma and small books',
  'c2bdc92878aa': 'Three brownies with chocolate sauce on a plate',
  '6f11f8c47e3f': 'White cake with a graduation cap, black, white and gold balls and the words "Class 2025"',
  'f0db9ed1baac': 'Small chocolate cake with melted chocolate inside, raspberries and sugar on top',
  '507208c9c05f': 'Stack of cookies cut open, filled with Nutella',
  '5e06a10d76e5': 'Chocolate cupcakes with chocolate cream and a piece of chocolate on top',
  '4656b66bb5f3': 'Cake with chocolate drips, chocolate bars on top and a "Happy Birthday" sign',
};

const CATEGORIES = { 'cup cake': 'Cupcakes', donuts: 'Donuts', 'custom cakes': 'Custom Cakes', 'wedding cakes': 'Wedding Cakes', 'weednig cakes': 'Wedding Cakes' };
export const categoryName = (name) => CATEGORIES[String(name || '').trim().toLowerCase()] || name;

const SPELLING = [
  [/\bChoclate\b/g, 'Chocolate'], [/\bCreame\b/g, 'Cream'], [/^brownies$/, 'Brownies'],
  [/^oft cookies/, 'Soft cookies'], [/^autiful/, 'Beautiful'], [/^creative cake/, 'Creative cake'], [/^delicious yummy/, 'Delicious yummy'], [/\bBROWNIES\b/g, 'brownies'],
  [/\b([Ff])lavor/g, '$1lavour'], [/\b([Ff])avorite/g, '$1avourite'], [/\b([Cc])olor(?=s?\b|ful|ed)/g, '$1olour'],
];
export const spell = (text) => SPELLING.reduce((all, [wrong, right]) => all.replace(wrong, right), text);

const onlyNew = (item, wanted) => Object.fromEntries(Object.entries(wanted).filter(([key, value]) => value !== undefined && item[key] !== value));

// What has to change in one product; {} when nothing has to
export const productChanges = (item) => {
  const category = categoryName(item.category);
  const code = fingerprint(item.image);
  const gone = Boolean(NOT_OURS[code]);
  // Only what the bakery's own text says. Everything else keeps the unit that the website shows
  // already, until the bakery confirms it.
  const box = !item.priceUnit && /\bset of (\d+)\b/i.exec(item.description || '');
  return onlyNew(item, {
    ...(item.name ? { name: spell(item.name) } : {}),
    ...(item.description ? { description: spell(item.description) } : {}),
    ...(item.category ? { category } : {}),
    ...(item.priceUnit ? {} : { priceUnit: box ? 'box' : totals.unitOf({ category }), ...(box ? { unitCount: Number(box[1]) } : {}) }),
    ...(gone ? { image: '' } : {}),
    hasPhoto: !gone && /^(data:image\/|https?:)/.test(item.image || ''),
    ...(!item.photoAlt && !gone ? { photoAlt: SHOWS[code] } : {}),
  });
};
export const categoryChanges = (item) => onlyNew(item, { name: categoryName(item.name) });
// The buttons for occasions in the app name a category
export const occasionChanges = (item) => onlyNew(item, { category: categoryName(item.category), ...(item.label ? { label: item.label.trim() } : {}) });

export const RULES = { products: productChanges, categories: categoryChanges, quick_actions: occasionChanges };
