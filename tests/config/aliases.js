// Shared by the unit tests and the page crawler: replaces Firebase with the
// in-memory fake, and lets the React Native app run in a browser-like page.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformWithOxc } from 'vite';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const at = (...p) => path.join(root, ...p);
const exact = (name, file) => ({ find: new RegExp(`^${name.replace(/[/\-.]/g, '\\$&')}$`), replacement: file });

export const fakeFirebase = ['app', 'auth', 'firestore', 'functions', 'storage']
  .map((name) => exact(`firebase/${name}`, at('tests/fakes', `${name}.js`)));

const appModule = (name) => at('customer-app/node_modules', name);

// `react-native` pieces without a browser version
export const mobileAliases = [
  ...fakeFirebase,
  ...['expo', 'expo-constants', 'expo-device', 'expo-notifications', 'expo-image-manipulator', 'expo-image-picker', 'expo-linear-gradient', 'expo-store-review']
    .map((name) => exact(name, at('tests/stubs', `${name}.js`))),
  exact('@expo/vector-icons', at('tests/stubs/vector-icons.js')),
  exact('@react-native-community/datetimepicker', at('tests/stubs/datetimepicker.js')),
  exact('react-native', appModule('react-native-web/dist/index.js')),
  exact('react', appModule('react/index.js')),
  exact('react/jsx-runtime', appModule('react/jsx-runtime.js')),
  exact('react/jsx-dev-runtime', appModule('react/jsx-dev-runtime.js')),
  exact('react-dom', appModule('react-dom/index.js')),
  exact('react-dom/client', appModule('react-dom/client.js')),
  exact('react-dom/test-utils', appModule('react-dom/test-utils.js')),
];

// The app keeps JSX in .js files and loads pictures with require()
export const mobileSource = () => ({
  name: 'customer-app-source',
  enforce: 'pre',
  async transform(code, id) {
    const file = id.split('?')[0].replace(/\\/g, '/');
    if (!file.endsWith('.js')) return null;
    // this package is published with JSX in it
    if (file.includes('/node_modules/') && !file.includes('/react-native-toast-message/')) return null;
    if (!/\/(customer-app|tests|website)\//.test(file)) return null;
    const imports = [];
    const source = code.replace(/require\((['"])([^'"]+\.png)\1\)/g, (_, _q, picture) => {
      imports.push(`import __picture${imports.length} from '${picture}';`);
      return `__picture${imports.length - 1}`;
    });
    // appended, so that line numbers in error messages stay correct
    return transformWithOxc(`${source}\n${imports.join('\n')}`, file, { lang: 'jsx', jsx: { runtime: 'automatic' } });
  },
});
