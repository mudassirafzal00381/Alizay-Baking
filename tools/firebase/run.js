// Starts the Firebase command line tool with the Java it needs.
// Run it from the project folder: `npm run firebase -- <command>`
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const env = { ...process.env };
env.FUNCTIONS_DISCOVERY_TIMEOUT ||= '60'; // seconds to load functions/index.js; 10 is too short on a busy small computer

if (process.platform === 'win32') {
  // An older Java may come first on this computer; the emulator needs 25
  const folder = path.join(env.ProgramFiles || 'C:\\Program Files', 'Eclipse Adoptium');
  let java;
  try { java = readdirSync(folder).find((name) => /^(jre|jdk)-25\b/.test(name)); } catch { /* Java is somewhere else */ }
  if (java) {
    env.JAVA_HOME = path.join(folder, java);
    // Windows calls it "Path"; two spellings in one environment would confuse it
    const key = Object.keys(env).find((name) => name.toLowerCase() === 'path') || 'PATH';
    env[key] = `${path.join(env.JAVA_HOME, 'bin')};${env[key] || ''}`;
  }
  // Java cannot open its internal sockets in some Windows temp folders
  // ("Unable to establish loopback connection"), so give it a plain one
  const sockets = '-Djdk.net.unixdomain.tmpdir=C:\\Users\\Public';
  env.JAVA_TOOL_OPTIONS = [env.JAVA_TOOL_OPTIONS, sockets].filter(Boolean).join(' ');
}

const tool = createRequire(import.meta.url).resolve('firebase-tools/lib/bin/firebase.js');
const child = spawn(process.execPath, [tool, ...process.argv.slice(2)], { stdio: 'inherit', env });
child.on('exit', (code) => process.exit(code ?? 1));
['SIGINT', 'SIGTERM'].forEach((signal) => process.on(signal, () => {})); // the tool closes the emulators itself
