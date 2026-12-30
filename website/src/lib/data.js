// Facts for Google (schema.org). Only what is really in the settings; ratings only from real
// reviews of customers with an account, which also stand on the page.
import { international, isTime, socialLinks } from './contact.js';
import { perUnit } from '../../../customer-app/src/utils/units.js';
import { FACTS, placeWords, shopMapLink } from '../../../customer-app/src/utils/shopFacts.js';
import { productPath } from './format.js';
import { SITE_URL } from './site.js';

// The name that Google writes above the address
export const websiteData = (settings) => ({ '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: settings.storeName, url: `${SITE_URL}/`, inLanguage: 'en-PK', publisher: { '@id': `${SITE_URL}/#bakery` } });

export const bakeryData = (settings, price) => ({
  '@context': 'https://schema.org',
  '@type': 'Bakery',
  '@id': `${SITE_URL}/#bakery`,
  name: settings.storeName,
  url: SITE_URL,
  description: `Home bakery in ${placeWords(settings)}: birthday, wedding and custom cakes, with home delivery.`,
  logo: `${SITE_URL}/icon.png`,
  hasMenu: `${SITE_URL}/menu`,
  ...(price ? { priceRange: price.text } : {}),
  image: `${SITE_URL}/share.jpg`,
  currenciesAccepted: 'PKR',
  paymentAccepted: 'Cash',
  ...(settings.phone ? { telephone: `+${international(settings.phone)}` } : {}),
  ...(settings.email ? { email: settings.email } : {}),
  ...(settings.address ? { address: { '@type': 'PostalAddress', streetAddress: settings.address, addressLocality: FACTS.area, addressRegion: 'Punjab', addressCountry: 'PK' } } : {}),
  ...(shopMapLink(settings) ? { hasMap: shopMapLink(settings) } : {}),
  areaServed: { '@type': 'City', name: placeWords(settings) },
  ...(isTime(settings.openTime) && isTime(settings.closeTime) ? { openingHoursSpecification: {
    '@type': 'OpeningHoursSpecification', opens: settings.openTime, closes: settings.closeTime,
    dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  } } : {}),
  ...(socialLinks(settings).length > 0 ? { sameAs: socialLinks(settings).map(([, link]) => link) } : {}),
});

export const productData = (product, reviews = []) => ({
  '@context': 'https://schema.org',
  '@type': 'Product',
  name: product.name,
  description: product.description || product.name,
  category: product.category,
  ...(product.hasPhoto ? { image: `${SITE_URL}${product.photo}` } : {}),
  brand: { '@type': 'Brand', name: 'Alizay Baking' },
  ...(product.rating?.count > 0 && reviews.length > 0 ? {
    aggregateRating: { '@type': 'AggregateRating', ratingValue: product.rating.average, ratingCount: product.rating.count, bestRating: 5, worstRating: 1 },
    review: reviews.slice(0, 5).map(({ name, rating, comment, day }) => ({ '@type': 'Review', author: { '@type': 'Person', name }, reviewRating: { '@type': 'Rating', ratingValue: rating, bestRating: 5 }, reviewBody: comment, ...(day ? { datePublished: day } : {}) })),
  } : {}),
  offers: {
    '@type': 'Offer',
    url: `${SITE_URL}${productPath(product)}`,
    priceCurrency: 'PKR',
    price: product.price,
    priceSpecification: { '@type': 'UnitPriceSpecification', priceCurrency: 'PKR', price: product.price, unitText: perUnit(product).slice(4) },
    availability: `https://schema.org/${product.inStock ? 'InStock' : 'OutOfStock'}`,
  },
});

// Where a page stands: [name, path], from the top
export const pathData = (steps) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: steps.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE_URL}${path}` })),
});

export const faqData = (questions) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: questions.map(([question, answer]) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } })),
});
