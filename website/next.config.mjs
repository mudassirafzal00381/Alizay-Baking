import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';
import { chooseProject } from '../customer-app/src/firebase/environments.js';
import { pickDatabase } from './src/lib/database.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export default (phase) => {
  const database = pickDatabase(phase === PHASE_DEVELOPMENT_SERVER ? 'dev' : 'build');
  chooseProject(database); // stops here when it is not set up
  console.log(`Database: ${database}`);
  return {
    env: {
      SHOP_DATABASE: database,
      // Both are public by design (docs/WEBSITE.md). The first one only exists in the emulator.
      WEBSITE_APP_ID: database === 'local' ? '1:000000000000:web:demo-website' : process.env.WEBSITE_APP_ID || '',
      // Netlify's settings file is only read while building
      SHOW_IN_GOOGLE: process.env.SHOW_IN_GOOGLE || '',
      GOOGLE_VERIFICATION: process.env.GOOGLE_VERIFICATION || '', // from Search Console, public by design (docs/GOOGLE.md)
      APP_CHECK_KEY: process.env.APP_CHECK_KEY || '',
      // Netlify tells the address of the website only while building
      ...(process.env.NETLIFY && !process.env.SITE_URL && process.env.URL ? { SITE_URL: process.env.URL } : {}),
      FREE_HOST: process.env.NETLIFY && process.env.SITE_NAME ? `${process.env.SITE_NAME}.netlify.app` : '',
    },
    headers: async () => [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' }, // nobody may put the checkout inside another page
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self), payment=()' },
      ],
    }],
    allowedDevOrigins: ['127.0.0.1'],
    poweredByHeader: false,
    turbopack: { root }, // prices, stock and database settings are shared with ../customer-app
    outputFileTracingRoot: root,
    outputFileTracingIncludes: { '/photo/*': ['../customer-app/assets/**/*.png', './assets/*.png'] }, // read by src/lib/photo.js
    images: {
      localPatterns: [{ pathname: '/photo/**' }, { pathname: '/cakes/**' }, { pathname: '/_next/static/media/**' }],
      minimumCacheTTL: 2678400, // the address of a photo changes when the photo does
    },
  };
};
