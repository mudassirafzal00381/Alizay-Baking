// Which Firebase project is used. Keep the same as customer-app/src/firebase/environments.js
// (a test compares them). These values are public by design; the data is protected by firestore.rules.
export const PROJECTS = {
  // The real bakery
  production: {
    apiKey: 'AIzaSyBvYSQlx1v0gv58WenX44sLskITr44CkqQ',
    authDomain: 'alizay-baking.firebaseapp.com',
    projectId: 'alizay-baking',
    storageBucket: 'alizay-baking.firebasestorage.app',
    messagingSenderId: '248332314974',
    appId: '1:248332314974:web:54463403be70bca228c7cf',
    measurementId: 'G-3EQHW15VNV',
  },
  // Online test project. Paste its config here after creating it: see docs/DATABASES.md
  staging: null,
  // Emulator on this computer. Names that start with "demo-" can never reach a real project.
  local: {
    apiKey: 'demo-key',
    authDomain: 'demo-alizay-baking.firebaseapp.com',
    projectId: 'demo-alizay-baking',
    storageBucket: 'demo-alizay-baking.appspot.com',
    appId: 'demo-app',
  },
};

export const PORTS = { auth: 9099, firestore: 8085, functions: 5001 };

// Where the Cloud Functions run. Choose it before the first deploy (see docs/GO_LIVE.md);
// functions/index.js must use the same place.
export const FUNCTIONS_REGION = 'us-central1';

// Stops with a clear message instead of quietly using another database
export const chooseProject = (name) => {
  if (!Object.hasOwn(PROJECTS, name)) throw new Error(`Unknown database "${name}". Use production, staging or local.`);
  const config = PROJECTS[name];
  if (!config) throw new Error('The staging Firebase project is not set up yet. See docs/DATABASES.md.');
  if (name !== 'production' && config.projectId === PROJECTS.production.projectId) {
    throw new Error(`The database "${name}" points to the real bakery. Please correct environments.js.`);
  }
  return config;
};
