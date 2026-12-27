// Looks for passwords and secret keys in every file that git knows: `npm run check:secrets`.
// With `history` it also reads everything that was ever committed.
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const KINDS = [
  ['private key', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/],
  ['service account', /"private_key_id"\s*:\s*"[0-9a-f]{20,}"/],
  ['Stripe key', /\b[sr]k_(?:live|test)_[0-9A-Za-z]{16,}/],
  ['GitHub token', /\b(?:gh[pousr]_[0-9A-Za-z]{30,}|github_pat_[0-9A-Za-z_]{30,})/],
  ['AWS key', /\bAKIA[0-9A-Z]{16}\b/],
  ['Google client secret', /\bGOCSPX-[0-9A-Za-z_-]{20,}/],
  ['Expo token', /\bEXPO_TOKEN\s*[=:]\s*["']?[0-9A-Za-z_-]{20,}/],
  ['Slack token', /\bxox[abprs]-[0-9A-Za-z-]{10,}/],
];
// The key of a Firebase app is not a secret: it only says which project is meant
export const findSecrets = (text) => KINDS.filter(([, sign]) => sign.test(text)).map(([name]) => name);

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 30 });
const main = () => {
  const found = [];
  if (process.argv[2] === 'history') {
    let commit = '';
    for (const line of git('log', '--all', '-p', '--no-color', '--no-ext-diff', '--format=commit %h').split('\n')) {
      if (line.startsWith('commit ')) commit = line;
      else if (line.startsWith('+')) findSecrets(line).forEach((name) => found.push(`${name} in ${commit}`));
    }
  } else {
    for (const file of git('ls-files', '-z').split('\0').filter(Boolean)) {
      if (/(^|\/)\.env(\.(?!example)|$)|service-?account.*\.json$|\.(pem|p12|p8|jks|keystore)$/i.test(file)) found.push(`secret file ${file}`);
      let text = '';
      try { if (statSync(file).size < 5e6) text = readFileSync(file, 'utf8'); } catch { continue; } // deleted, not yet committed
      findSecrets(text).forEach((name) => found.push(`${name} in ${file}`));
    }
  }
  found.forEach((line) => console.error(line)); // never the secret itself: this is printed on GitHub
  console.log(found.length ? 'Secrets found. Remove them and replace them where they came from.' : 'No secrets found.');
  process.exitCode = found.length ? 1 : 0;
};
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main();
