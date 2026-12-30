// Facts for Google (schema.org). Only what is really in the settings; no ratings.
import { international, isTime } from './contact.js';
import { perUnit } from '../../../customer-app/src/utils/units.js';
import { productPath } from './format.js';
import { SITE_URL } from './site.js';

export const bakeryData = (settings) => ({
  '@context': 'https://schema.org',
  '@type': 'Bakery',
  '@id': `${SITE_URL}/#bakery`,
  name: settings.storeName,
  url: SITE_URL,
  image: `${SITE_URL}/share.jpg`,
  currenciesAccepted: 'PKR',
  paymentAccepted: 'Cash',
  ...(settings.phone ? { telephone: `+${international(settings.phone)}` } : {}),
  ...(settings.email ? { email: settings.email } : {}),
  ...(settings.address ? { address: { '@type': 'PostalAddress', streetAddress: settings.address, addressCountry: 'PK' } } : {}),
  ...(isTime(settings.openTime) && isTime(settings.closeTime) ? { openingHoursSpecification: {
    '@type': 'OpeningHoursSpecification', opens: settings.openTime, closes: settings.closeTime,
    dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  } } : {}),
  ...([settings.instagram, settings.facebook, settings.googleLink].some(Boolean) ? { sameAs: [settings.instagram, settings.facebook, settings.googleLink].filter(Boolean) } : {}),
});

export const productData = (product) => ({
  '@context': 'https://schema.org',
  '@type': 'Product',
  name: product.name,
  description: product.description || product.name,
  category: product.category,
  ...(product.hasPhoto ? { image: `${SITE_URL}${product.photo}` } : {}),
  brand: { '@type': 'Brand', name: 'Alizay Baking' },
  offers: {
    '@type': 'Offer',
    url: `${SITE_URL}${productPath(product)}`,
    priceCurrency: 'PKR',
    price: product.price,
    priceSpecification: { '@type': 'UnitPriceSpecification', priceCurrency: 'PKR', price: product.price, unitText: perUnit(product).slice(4) },
    availability: `https://schema.org/${product.inStock ? 'InStock' : 'OutOfStock'}`,
  },
});

export const faqData = (questions) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: questions.map(([question, answer]) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } })),
});
