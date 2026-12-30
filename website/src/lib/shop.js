// The menu and shop details that the bakery manages in the admin panel.
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { getDocument, listDocs, listWhere } from './firestore.js';
import { getDiscount, getItemTotal, isCake, toNumber } from '../../../customer-app/src/utils/pricing.js';
import { unitOf } from '../../../customer-app/src/utils/units.js';
import { isInStock } from '../../../customer-app/src/utils/stock.js';
import { dayLimit, productLead } from '../../../customer-app/src/utils/delivery.js';
import { flavourChoicesOf, perPound } from '../../../customer-app/src/utils/cakeChoices.js';
import { flavoursOf, occasionsOf, sameName, shownOccasions } from '../../../customer-app/src/utils/occasions.js';
import { activeOffers } from '../../../customer-app/src/utils/offers.js';
import { ratingOf } from '../../../customer-app/src/utils/stars.js';
import { socialPages } from '../../../customer-app/src/utils/shopFacts.js';
import { ABOUT_FIELDS, isRealReview, toAbout, toWork } from '../../../customer-app/src/utils/ourWork.js';
import { slugify, withSlugs } from '../../../customer-app/src/utils/links.js';
import { foodFacts } from '../../../customer-app/src/utils/shopWords.js';
import { cleanFields, FALLBACK_CONFIG, getFallbackKey } from '../../../customer-app/src/utils/builder.js';

// Seconds. After that the menu is read again.
export const FRESH_FOR = 45;

const PRODUCT_FIELDS = ['name', 'category', 'price', 'discount', 'stock', 'isAvailable', 'featured', 'isFeatured', 'description', 'occasion', 'occasions', 'flavours',
  'leadHours', 'ingredients', 'allergens', 'eggless', 'halal', 'priceUnit', 'unitCount', 'hasPhoto', 'photoAlt', 'allergensChecked', 'sugarFree', 'storage', 'flavourChoices', 'ownWork', 'bestseller', 'earlierNames'];
const SETTINGS_FIELDS = ['storeName', 'email', 'phone', 'whatsapp', 'instagram', 'facebook', 'tiktok', 'openTime', 'closeTime', 'customPricingTiers',
  'address', 'foodLicence', 'deliveryAreas', 'playStoreLink', 'appStoreLink', 'mapsLink', 'replyFrom', 'replyTo', 'deliveryFee', 'deliveryFreeAbove', 'advancePercent', 'advanceFrom', 'advanceForCustom', 'deliveryZones', 'deliverySlots', 'customLeadHours',
  'defaultLeadHours', 'weddingLeadHours', 'orderDays', 'eventDays', 'closedDates', 'maxOrdersPerDay', 'offers',
  'showEstimate', 'servingsFrom', 'servingsTo', 'tierPounds', 'extraTierPrice', 'replyWithin', 'eventContact', 'googleLink'];
const WORK_FIELDS = ['title', 'occasion', 'pounds', 'serves', 'price', 'tiers', 'flavour', 'atEvent', 'createdAt'];
const REVIEW_FIELDS = ['productId', 'rating', 'userId', 'userName', 'comment', 'createdAt', 'addedBy', 'source', 'sourceLink', 'occasion', 'hasPhoto'];

// The address changes with the document, so that a photo can be kept for a long time
const photoOf = (collection, { id, updateTime }) => `/photo/${collection}/${encodeURIComponent(id)}?v=${Date.parse(updateTime) || 0}`;

// What one lb, piece, box or dozen costs. The app's own price rules are used.
export const toProduct = (doc, settings, reviews = []) => {
  const line = { productPrice: doc.price, quantity: 1, sizeMultiplier: 1 };
  const discount = getDiscount(doc.discount);
  return {
    id: doc.id,
    name: String(doc.name || 'Cake'),
    createTime: doc.createTime || '',
    earlierNames: Array.isArray(doc.earlierNames) ? doc.earlierNames.map(String) : [], // old links still arrive
    category: String(doc.category || ''),
    description: String(doc.description || ''),
    occasions: occasionsOf(doc),
    flavours: flavoursOf(doc),
    flavourChoices: flavourChoicesOf(doc), // the customer picks one of them
    rating: ratingOf(reviews.filter((review) => review.productId === doc.id)), // { count, average }
    basePrice: toNumber(doc.price), // for sums with weight and quantity
    price: getItemTotal({ ...line, discount }),
    fullPrice: getItemTotal(line),
    discount,
    priceUnit: unitOf(doc),
    unitCount: toNumber(doc.unitCount),
    inStock: isInStock(doc),
    leadHours: productLead(settings, doc), // its own, or what Settings says for this kind
    serves: perPound(settings), // people for one lb
    facts: foodFacts(doc, settings),
    featured: doc.featured === true || doc.isFeatured === true,
    bestseller: doc.bestseller === true, // the owner says: this is one of the products we sell most
    photo: photoOf('products', doc),
    hasPhoto: doc.hasPhoto !== false,
    ownWork: doc.ownWork === true && doc.hasPhoto !== false, // the bakery says: we made this cake
    photoAlt: doc.hasPhoto === false ? `${doc.name || 'Cake'}: photo coming soon` : String(doc.photoAlt || doc.name || 'Cake'),
  };
};

// Parts without which the shop still opens
const orNone = (loading, name, none) => loading.catch((error) => { console.error(`${name} could not be read:`, error.message); return none; });

export const loadShop = async () => {
  const [products, categories, settings, sliders, saved, reviews, works, about, front] = await Promise.all([
    listDocs('products', PRODUCT_FIELDS),
    listDocs('categories', ['name', 'emoji', 'status']),
    getDocument('settings/global', SETTINGS_FIELDS),
    listDocs('homeSliders', ['createdAt']),
    listDocs('quick_actions', ['label', 'category', 'status']),
    orNone(listWhere('reviews', 'isApproved', true, ['productId', 'rating', 'userId']), 'The reviews', []),
    orNone(listWhere('portfolio', 'shown', true, WORK_FIELDS), 'The portfolio', []),
    orNone(getDocument('settings/about', ['name', 'hasPhoto', ...ABOUT_FIELDS.map(([key]) => key)]), 'About us', null),
    orNone(getDocument('settings/shopfront', ['hasPhoto', 'alt']), 'The photo of the shop', null),
  ]);
  // Stars come only from customers with an account: the samples from the beginning have none, and
  // the reviews that the bakery picked and typed in must not make the average better
  const real = reviews.filter((review) => review.userId);
  const shown = withSlugs(products.map((doc) => toProduct(doc, settings, real)).filter((product) => product.fullPrice > 0));
  return {
    occasions: shownOccasions(shown, saved),
    loadedAt: Date.now(),
    sliders: sliders.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).map((item) => ({ id: item.id, photo: photoOf('homeSliders', item) })),
    products: shown,
    works: works.filter((doc) => doc.title).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).map((doc) => ({ ...toWork(doc), photo: photoOf('portfolio', doc) })),
    about: { ...toAbout(about), photo: about ? photoOf('settings', about) : '', shopPhoto: front?.hasPhoto === true ? { photo: photoOf('settings', front), alt: String(front.alt || '') } : null },
    categories: categories.filter((item) => item.name && item.status !== 'Inactive')
      .map((item) => ({ id: item.id, name: String(item.name), emoji: String(item.emoji || ''), photo: photoOf('categories', item) })),
    settings: {
      ...settings,
      ...socialPages(settings),
      storeName: settings?.storeName || 'Alizay Baking',
      tiers: (settings?.customPricingTiers || []).filter((tier) => tier?.name && toNumber(tier.price) > 0),
    },
  };
};

// With the database in the name: a saved menu must never be shown for another database
export const kept = (name) => [name, String(process.env.SHOP_DATABASE)];
// A new name whenever toProduct gets new fields: a copy saved by the previous version does not have them
const savedShop = unstable_cache(loadShop, kept('shop-with-tiktok'), { revalidate: FRESH_FOR });

// The saved menu is given out once more after it has expired, also hours later when nobody
// visited in between. Such an old one is loaded again; it is only used when that fails.
// Pages to look at may be up to ten minutes old: the visitor does not wait for the database, and
// the next one sees the new menu. Where somebody orders, it is never older than a minute.
export const LOOKING = 600000;
export const ORDERING = 58000;
export const getFreshShop = async (most = ORDERING) => {
  const saved = await savedShop();
  if (Date.now() - saved.loadedAt < most) return saved;
  return loadShop().catch((error) => { console.error('The menu could not be refreshed:', error); return saved; });
};
export const getShop = cache(() => getFreshShop(LOOKING));
export const getShopNow = cache(() => getFreshShop(ORDERING)); // cart, checkout, custom cake

// What customers wrote about one product: approved by the bakery and from an account, newest
// first. Only the first name is shown.
const DAY = (row) => String(row.createdAt || '').slice(0, 10);
export const toReviews = (rows, productId) => rows
  .filter((row) => row.userId && row.productId === productId && row.rating >= 1 && row.rating <= 5 && String(row.comment || '').trim())
  .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
  .map((row) => ({ id: row.id, name: String(row.userName || '').trim().split(/\s+/)[0] || 'Customer', rating: row.rating, comment: String(row.comment).trim(), day: DAY(row) }));
// Every approved review with words, for the first page and the pages of occasions. One that the
// bakery has entered shows where it was written; stars only if the customer gave some.
export const toVoices = (rows, occasion) => rows
  .filter((row) => isRealReview(row) && String(row.comment || '').trim() && (!occasion || sameName(row.occasion, occasion)))
  .sort((a, b) => (b.hasPhoto === true) - (a.hasPhoto === true) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
  .map((row) => ({
    id: row.id,
    name: (row.userId ? String(row.userName || '').trim().split(/\s+/)[0] : String(row.userName || '').trim()) || 'Customer',
    rating: row.rating >= 1 && row.rating <= 5 ? row.rating : 0,
    comment: String(row.comment).trim(),
    occasion: String(row.occasion || '').trim(),
    source: row.userId ? 'our app' : row.source,
    link: !row.userId && /^https:\/\//.test(row.sourceLink || '') ? row.sourceLink : '',
    photo: !row.userId && row.hasPhoto === true ? photoOf('reviews', row) : '',
    day: DAY(row),
  }));
const savedReviews = unstable_cache(() => listWhere('reviews', 'isApproved', true, REVIEW_FIELDS), kept('reviews-with-source'), { revalidate: FRESH_FOR });
// Without them the page still opens
export const getReviews = async (productId) => {
  try { return toReviews(await savedReviews(), productId); } catch (error) { console.error('The reviews could not be read:', error.message); return []; }
};

export const getVoices = async (occasion) => {
  try { return toVoices(await savedReviews(), occasion); } catch (error) { console.error('The reviews could not be read:', error.message); return []; }
};

// The shop window: what the owner has marked as sold most, as soon as there are three of them.
// Otherwise the menu, featured products first, and nothing is claimed. Nothing sold out.
export const shopWindow = (products) => {
  const open = [...products].filter((item) => item.inStock).sort((a, b) => b.hasPhoto - a.hasPhoto || b.featured - a.featured);
  const sold = open.filter((item) => item.bestseller);
  const list = sold.length >= 3 ? sold : open;
  return { title: sold.length >= 3 ? 'Our bestsellers' : 'From our menu', products: list.slice(0, list.length >= 9 ? 9 : list.length >= 5 ? 5 : 4) }; // these numbers fill the rows
};

// Products that go with this one: the same kind, occasion or flavour. With a cake only cakes.
export const relatedTo = (product, products, most = 4) => {
  const shared = (a, b) => a.filter((name) => b.some((other) => sameName(name, other))).length;
  const near = (item) => (sameName(item.category, product.category) ? 3 : 0) + 2 * shared(item.occasions, product.occasions) + 2 * shared(item.flavours, product.flavours);
  return products.filter((item) => item.id !== product.id && item.inStock && near(item) > 0 && (!isCake(product.category) || isCake(item.category)))
    .sort((a, b) => near(b) - near(a)).slice(0, most);
};

// What counts today: offers of the bakery, and products with a lower price
export const offersOf = ({ settings, products }, now) => ({ offers: activeOffers(settings, now), lower: products.filter((item) => item.discount > 0).sort((a, b) => b.discount - a.discount) });
export const hasOffers = (shop, now) => Object.values(offersOf(shop, now)).some((list) => list.length > 0);

export const inCategory = (products, category) => products.filter((item) => sameName(item.category, category.name));

// Category names that were corrected, so that old links and search results still arrive
const OLD_CATEGORIES = { 'chocolate-cake': 'cakes', 'vanilla-cake': 'cakes', 'anniversary-cake': 'cakes', 'baby-cake': 'cakes', cake: 'cakes', 'cup-cake': 'cupcakes', 'cup-cakes': 'cupcakes', 'weednig-cakes': 'wedding-cakes' };
// `moved`: the address is an old one and the visitor has to be sent on
export const findCategory = (categories, slug) => {
  const named = (name) => categories.find((item) => slugify(item.name) === name);
  const category = named(slug);
  return category ? { category, moved: false } : { category: named(OLD_CATEGORIES[slug]), moved: true };
};

export { searchProducts } from './search.js';

// Occasions with a picture: the photo of a product that is mainly for it, a cake if there is one,
// and if possible not the same one twice. A cake that we have made ourselves comes first.
export const withPhotos = (occasions, products, works = []) => {
  const used = new Set();
  return occasions.map((name) => {
    const own = works.find((item) => sameName(item.occasion, name));
    if (own) return { id: name, name, photo: own.photo };
    const far = (item) => (sameName(item.occasions[0], name) ? 0 : 1) + (/cake/i.test(item.category) && !/cup/i.test(item.category) ? 0 : 1);
    const fits = products.filter((item) => item.hasPhoto && item.occasions.some((one) => sameName(one, name))).sort((a, b) => far(a) - far(b));
    const best = fits.find(({ id }) => !used.has(id)) || fits[0];
    if (best) used.add(best.id);
    return { id: name, name, photo: (best || products.find((item) => item.occasions.some((one) => sameName(one, name)))).photo };
  });
};

// The questions of the custom cake builder, the same as in the app
export const loadQuestions = async (categories) => {
  const saved = await listDocs('builderConfig', ['fields']);
  return categories.map(({ name }) => {
    const key = name.trim().toLowerCase();
    const fields = cleanFields(saved.find((item) => decodeURIComponent(item.id) === key.replace(/\//g, '-'))?.fields);
    return { name, fields: (fields.length > 0 ? fields : FALLBACK_CONFIG[getFallbackKey(key)]).map(({ name: question, type, options }) => ({ name: question, type, options })) };
  });
};
export const getQuestions = unstable_cache(loadQuestions, kept('questions'), { revalidate: FRESH_FOR });

// Only what the cart and checkout need, to keep those pages small
export const toMenu = (products) => Object.fromEntries(products.map(({ id, name, slug, basePrice, discount, priceUnit, unitCount, inStock, photo, photoAlt, category, occasions, flavourChoices, leadHours: hours }) => [id, { id, name, slug, category, occasions, flavourChoices, basePrice, discount, priceUnit, unitCount, inStock, photo, photoAlt, leadHours: hours }]));

// Fees, times and preparation time, as the cart and the checkout need them
// (not how many orders a day has, only that there is a limit)
export const toRules = (settings) => ({
  ...Object.fromEntries(['openTime', 'closeTime', 'deliveryFee', 'deliveryFreeAbove', 'deliveryZones', 'deliverySlots', 'defaultLeadHours', 'weddingLeadHours', 'customLeadHours', 'orderDays', 'eventDays', 'closedDates',
    'customPricingTiers', 'showEstimate', 'servingsFrom', 'servingsTo', 'tierPounds', 'extraTierPrice'].map((key) => [key, settings[key]])),
  limitDays: dayLimit(settings) > 0,
});
