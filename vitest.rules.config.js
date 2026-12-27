import path from 'node:path';
import { defineConfig } from 'vitest/config';
import { fakeFirebase, mobileAliases, mobileSource, root } from './tests/config/aliases.js';

const common = { environment: 'node', testTimeout: 15000, hookTimeout: 30000 };
// The first call of a function takes some seconds
const slow = { ...common, testTimeout: 60000, hookTimeout: 60000 };

// Runs inside the Firebase emulators: `npm run test:rules`
export default defineConfig({
  test: {
    maxWorkers: 3, // the files use separate projects, so they can run together
    projects: [
      { test: { name: 'rules', include: ['tests/rules/**/*.test.js'], ...common } },
      // The real Cloud Functions, called like a phone or browser does
      { test: { name: 'server', include: ['tests/local/server.test.js'], ...slow } },
      // One order from the first press to the review, with the admin panel's own code
      { define: { 'import.meta.env.VITE_DATABASE': '"local"' }, test: { name: 'journey', include: ['tests/local/journey.test.js'], ...slow } },
      // The customer app's own code with the real Firebase library and the real rules
      {
        plugins: [mobileSource()],
        define: { __DEV__: 'true' },
        resolve: {
          alias: [
            ...mobileAliases.filter((alias) => !fakeFirebase.includes(alias)),
            // one copy of Firebase for the app and its test
            { find: /^firebase\/(app|auth|firestore|functions|storage)$/, replacement: path.join(root, 'customer-app/node_modules/firebase/$1') },
            { find: /^@react-native-async-storage\/async-storage$/, replacement: path.join(root, 'tests/stubs/async-storage.js') },
          ],
        },
        test: { name: 'app', include: ['tests/local/app.test.js'], server: { deps: { inline: [/react-native/] } }, ...slow },
      },
    ],
  },
});
