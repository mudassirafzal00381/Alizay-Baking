// The menu and shop details that the bakery manages in the admin panel.
import { unstable_cache } from 'next/cache';
import { getDocument, listDocs } from './firestore.js';
import { getDiscount, getItemTotal, isCake, toNumber } from '../../../customer-app/src/utils/pricing.js';
import { isInStock } from '../../../customer-app/src/utils/stock.js';

// Seconds. A changed price or stock has to be on the website within a minute.
export const FRESH_FOR = 45;

const PRODUCT_FIELDS = ['name', 'category', 'price', 'discount', 'stock', 'isAvailable', 'featured', 'isFeatured', 'description', 'occasion'];
const SETTINGS_FIELDS = ['storeName', 'email', 'phone', 'whatsapp', 'instagram', 'facebook', 'openTime', 'closeTime', 'customPricingTiers'];

// The address changes with the document, so that a photo can be kept for a long time
const photoOf = (collection, { id, updateTime }) => `/photo/${collection}/${encodeURIComponent(id)}?v=${Date.parse(updateTime) || 0}`;

// What one pound, or one piece, costs. The app's own price rules are used.
export const toProduct = (doc) => {
  const line = { productPrice: doc.price, quantity: 1, sizeMultiplier: 1 };
  const discount = getDiscount(doc.discount);
  return {
    id: doc.id,
    name: String(doc.name || 'Cake'),
    category: String(doc.category || ''),
    description: String(doc.description || ''),
    occasion: String(doc.occasion || ''),
    price: getItemTotal({ ...line, discount }),
    fullPrice: getItemTotal(line),
    discount,
    unit: isCake(doc.category) ? 'lb' : 'piece',
    inStock: isInStock(doc),
    featured: doc.featured === true || doc.isFeatured === true,
    photo: photoOf('products', doc),
  };
};

export const loadShop = async () => {
  const [products, categories, settings] = await Promise.all([
    listDocs('products', PRODUCT_FIELDS),
    listDocs('categories', ['name', 'emoji', 'status']),
    getDocument('settings/global', SETTINGS_FIELDS),
  ]);
  return {
    products: products.map(toProduct).filter((product) => product.fullPrice > 0),
    categories: categories.filter((item) => item.name && item.status !== 'Inactive')
      .map((item) => ({ id: item.id, name: String(item.name), emoji: String(item.emoji || ''), photo: photoOf('categories', item) })),
    settings: {
      ...settings,
      storeName: settings?.storeName || 'Alizay Baking',
      tiers: (settings?.customPricingTiers || []).filter((tier) => tier?.name && toNumber(tier.price) > 0),
    },
  };
};

export const getShop = unstable_cache(loadShop, ['shop'], { revalidate: FRESH_FOR });
