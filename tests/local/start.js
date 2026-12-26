// Started by `npm run db` inside the emulator: adds example data and keeps it running.
import { ACCOUNTS, fillEmulator } from './data.js';

await fillEmulator();
console.log('\nTest database is ready. Nothing here touches the real bakery.');
console.log('Now run "npm run dev" for the admin panel, or "npm start" in customer-app. The website: docs/WEBSITE.md.');
ACCOUNTS.forEach(({ email, password }) => console.log(`  ${email}  /  ${password}`));
console.log('Press Ctrl+C to stop. All test data is then forgotten.\n');
setInterval(() => {}, 1 << 30);
