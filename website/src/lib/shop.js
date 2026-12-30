// The menu and shop details that the bakery manages in the admin panel.
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { getDocument, listDocs } from './firestore.js';
import { getDiscount, getItemTotal, toNumber } from '../../../customer-app/src/utils/pricing.js';
import { unitOf } from '../../../customer-app/src/utils/units.js';
import { isInStock } from '../../../customer-app/src/utils/stock.js';
import { dayLimit, productLead } from '../../../customer-app/src/utils/delivery.js';
import { slugify } from '../../../customer-app/src/utils/links.js';
import { foodFacts } from '../../../customer-app/src/utils/shopWords.js';
import { cleanFields, FALLBACK_CONFIG, getFallbackKey } from '../../../customer-app/src/utils/builder.js';

// Seconds. A changed price or stock has to be on the website within a minute.
export const FRESH_FOR = 45;

const PRODUCT_FIELDS = ['name', 'category', 'price', 'discount', 'stock', 'isAvailable', 'featured', 'isFeatured', 'description', 'occasion',
  'leadHours', 'ingredients', 'allergens', 'eggless', 'halal', 'priceUnit', 'unitCount', 'hasPhoto', 'photoAlt'];
const SETTINGS_FIELDS = ['storeName', 'email', 'phone', 'whatsapp', 'instagram', 'facebook', 'openTime', 'closeTime', 'customPricingTiers',
  'address', 'foodLicence', 'deliveryAreas', 'playStoreLink', 'appStoreLink', 'mapsLink', 'replyFrom', 'replyTo', 'deliveryFee', 'deliveryFreeAbove', 'advancePercent', 'advanceFrom', 'advanceForCustom', 'deliveryZones', 'deliverySlots', 'customLeadHours',
  'defaultLeadHours', 'weddingLeadHours', 'orderDays', 'eventDays', 'closedDates', 'maxOrdersPerDay'];

// The address changes with the document, so that a photo can be kept for a long time
const photoOf = (collection, { id, updateTime }) => `/photo/${collection}/${encodeURIComponent(id)}?v=${Date.parse(updateTime) || 0}`;

// What one lb, piece, box or dozen costs. The app's own price rules are used.
export const toProduct = (doc, settings) => {
  const line = { productPrice: doc.price, quantity: 1, sizeMultiplier: 1 };
  const discount = getDiscount(doc.discount);
  return {
    id: doc.id,
    name: String(doc.name || 'Cake'),
    category: String(doc.category || ''),
    description: String(doc.description || ''),
    occasion: String(doc.occasion || ''),
    basePrice: toNumber(doc.price), // for sums with weight and quantity
    price: getItemTotal({ ...line, discount }),
    fullPrice: getItemTotal(line),
    discount,
    priceUnit: unitOf(doc),
    unitCount: toNumber(doc.unitCount),
    inStock: isInStock(doc),
    leadHours: productLead(settings, doc), // its own, or what Settings says for this kind
    facts: foodFacts(doc, settings),
    featured: doc.featured === true || doc.isFeatured === true,
    photo: photoOf('products', doc),
    hasPhoto: doc.hasPhoto !== false,
    photoAlt: doc.hasPhoto === false ? `${doc.name || 'Cake'}: photo coming soon` : String(doc.photoAlt || doc.name || 'Cake'),
  };
};

export const loadShop = async () => {
  const [products, categories, settings, sliders] = await Promise.all([
    listDocs('products', PRODUCT_FIELDS),
    listDocs('categories', ['name', 'emoji', 'status']),
    getDocument('settings/global', SETTINGS_FIELDS),
    listDocs('homeSliders', ['createdAt']),
  ]);
  return {
    loadedAt: Date.now(),
    sliders: sliders.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).map((item) => ({ id: item.id, photo: photoOf('homeSliders', item) })),
    products: products.map((doc) => toProduct(doc, settings)).filter((product) => product.fullPrice > 0),
    categories: categories.filter((item) => item.name && item.status !== 'Inactive')
      .map((item) => ({ id: item.id, name: String(item.name), emoji: String(item.emoji || ''), photo: photoOf('categories', item) })),
    settings: {
      ...settings,
      storeName: settings?.storeName || 'Alizay Baking',
      tiers: (settings?.customPricingTiers || []).filter((tier) => tier?.name && toNumber(tier.price) > 0),
    },
  };
};

// A new name whenever toProduct gets new fields: a copy saved by the previous version does not have them
const savedShop = unstable_cache(loadShop, ['shop-with-shared-facts'], { revalidate: FRESH_FOR });

// The saved menu is given out once more after it has expired, also hours later when nobody
// visited in between. Such an old one is loaded again; it is only used when that fails.
export const getFreshShop = async () => {
  const saved = await savedShop();
  if (Date.now() - saved.loadedAt < 58000) return saved;
  return loadShop().catch((error) => { console.error('The menu could not be refreshed:', error); return saved; });
};
export const getShop = cache(getFreshShop);

const sameName = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
export const inCategory = (products, category) => products.filter((item) => sameName(item.category, category.name));

// Category names that were corrected, so that old links and search results still arrive
const OLD_CATEGORIES = { 'cup-cake': 'cupcakes', 'cup-cakes': 'cupcakes', 'weednig-cakes': 'wedding-cakes' };
// `moved`: the address is an old one and the visitor has to be sent on
export const findCategory = (categories, slug) => {
  const named = (name) => categories.find((item) => slugify(item.name) === name);
  const category = named(slug);
  return category ? { category, moved: false } : { category: named(OLD_CATEGORIES[slug]), moved: true };
};

// Every word has to appear somewhere: in the name, category, occasion or description
export const searchProducts = (products, text) => {
  const words = String(text || '').toLowerCase().split(/\s+/).filter(Boolean);
  return products.filter((item) => {
    const all = `${item.name} ${item.category} ${item.occasion} ${item.description} ${item.facts.badges.join(' ')}`.toLowerCase();
    return words.every((word) => all.includes(word));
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
export const getQuestions = unstable_cache(loadQuestions, ['questions'], { revalidate: FRESH_FOR });

// Only what the cart and checkout need, to keep those pages small
export const toMenu = (products) => Object.fromEntries(products.map(({ id, name, basePrice, discount, priceUnit, unitCount, inStock, photo, photoAlt, category, occasion, leadHours: hours }) => [id, { id, name, category, occasion, basePrice, discount, priceUnit, unitCount, inStock, photo, photoAlt, leadHours: hours }]));

// Fees, times and preparation time, as the cart and the checkout need them
// (not how many orders a day has, only that there is a limit)
export const toRules = (settings) => ({
  ...Object.fromEntries(['openTime', 'closeTime', 'deliveryFee', 'deliveryFreeAbove', 'deliveryZones', 'deliverySlots', 'defaultLeadHours', 'weddingLeadHours', 'customLeadHours', 'orderDays', 'eventDays', 'closedDates'].map((key) => [key, settings[key]])),
  limitDays: dayLimit(settings) > 0,
});
