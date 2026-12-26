import path from 'node:path';
import { defineConfig } from 'vitest/config';
import { fakeFirebase, mobileAliases, mobileSource, root } from './tests/config/aliases.js';

const common = { environment: 'node', fileParallelism: false, testTimeout: 15000, hookTimeout: 30000 };

// Runs inside the Firebase emulators: `npm run test:rules`
export default defineConfig({
  test: {
    fileParallelism: false,
    projects: [
      { test: { name: 'rules', include: ['tests/rules/**/*.test.js'], ...common } },
      // The customer app's own code with the real Firebase library and the real rules
      {
        plugins: [mobileSource()],
        define: { __DEV__: 'true' },
        resolve: {
          alias: [
            ...mobileAliases.filter((alias) => !fakeFirebase.includes(alias)),
            // one copy of Firebase for the app and its test
            { find: /^firebase\/(app|auth|firestore|storage)$/, replacement: path.join(root, 'customer-app/node_modules/firebase/$1') },
            { find: /^@react-native-async-storage\/async-storage$/, replacement: path.join(root, 'tests/stubs/async-storage.js') },
          ],
        },
        test: { name: 'app', include: ['tests/local/**/*.test.js'], server: { deps: { inline: [/react-native/] } }, ...common },
      },
    ],
  },
});
