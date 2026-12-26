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
    env: { SHOP_DATABASE: database },
    poweredByHeader: false,
    turbopack: { root }, // prices, stock and database settings are shared with ../customer-app
    outputFileTracingRoot: root,
    images: {
      localPatterns: [{ pathname: '/photo/**' }, { pathname: '/_next/static/media/**' }],
      minimumCacheTTL: 2678400, // the address of a photo changes when the photo does
    },
  };
};
