import path from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fakeFirebase, mobileAliases, mobileSource, root } from './tests/config/aliases.js';

// The bakery's time zone, so that date tests give the same result on every computer
process.env.TZ = 'Asia/Karachi';

export default defineConfig({
  test: {
    projects: [
      {
        plugins: [react()],
        define: { 'import.meta.env.VITE_DATABASE': '"local"' },
        resolve: { alias: fakeFirebase },
        test: {
          name: 'admin',
          testTimeout: 20000, // filling in long forms is slow on a small computer
          environment: 'jsdom',
          include: ['tests/admin/**/*.test.jsx'],
          setupFiles: ['tests/config/setup-admin.js'],
        },
      },
      {
        plugins: [mobileSource()],
        define: { __DEV__: 'true' },
        resolve: {
          alias: [
            ...mobileAliases,
            // the ES module build, so that it uses the app's React and not the admin panel's
            { find: /^@testing-library\/react$/, replacement: path.join(root, 'node_modules/@testing-library/react/dist/@testing-library/react.esm.js') },
            { find: /^react-native-toast-message$/, replacement: path.join(root, 'tests/stubs/toast.js') },
            { find: /^react-native-safe-area-context$/, replacement: path.join(root, 'tests/stubs/safe-area.js') },
            { find: /^@react-native-community\/netinfo$/, replacement: path.join(root, 'tests/stubs/netinfo.js') },
            { find: /^@react-navigation\/native$/, replacement: path.join(root, 'tests/stubs/navigation.js') },
            { find: /^@react-native-async-storage\/async-storage$/, replacement: path.join(root, 'tests/stubs/async-storage.js') },
          ],
        },
        test: {
          name: 'mobile',
          environment: 'jsdom',
          include: ['tests/mobile/**/*.test.js'],
          setupFiles: ['tests/config/setup-mobile.js'],
          server: { deps: { inline: [/react-native/, /@testing-library/] } },
        },
      },
      { plugins: [mobileSource()], resolve: { alias: [{ find: 'next/cache', replacement: path.join(root, 'website/node_modules/next/cache.js') }, { find: /^react$/, replacement: path.join(root, 'node_modules/react/index.js') }] }, test: { name: 'website', testTimeout: 20000, environment: 'node', include: ['tests/website/**/*.test.{js,jsx}'] } },
      { test: { name: 'functions', testTimeout: 20000, environment: 'node', include: ['tests/functions/**/*.test.js'] } },
    ],
  },
});
