// Reads the finished file for the store and compares it with what Google and Apple ask for.
//   npm run check:build path/to/app.aab     (or .ipa)
// Rules read on 27 December 2026, see docs/STORES.md. Nothing is sent anywhere.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';

export const RULES = { appId: 'com.alizaybaking.app', targetSdk: 36, pageSize: 16384, iosSdk: 26, minIos: 13, dexMb: 10 };
// What the app really uses. Everything else must be explained in the store, so it is reported.
export const PERMISSIONS = ['INTERNET', 'ACCESS_NETWORK_STATE', 'ACCESS_WIFI_STATE', 'CAMERA', 'VIBRATE', 'WAKE_LOCK', 'POST_NOTIFICATIONS', 'RECEIVE_BOOT_COMPLETED'].map((name) => `android.permission.${name}`)
  .concat('com.google.android.c2dm.permission.RECEIVE', `${RULES.appId}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`);
// Small numbers on the app icon of single phone makers, added by expo-notifications
const BADGES = /^(com\.(sec|htc|sonyericsson|sonymobile|anddoes|majeur|huawei|oppo)|me\.everything|android\.permission\.READ_APP_BADGE)/;

export const readZip = (file) => {
  let end = file.length - 22;
  while (end >= 0 && file.readUInt32LE(end) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error('This is not an .aab or .ipa file.');
  const entries = new Map();
  let at = file.readUInt32LE(end + 16);
  for (let i = 0; i < file.readUInt16LE(end + 10); i += 1) {
    const [method, size, full] = [file.readUInt16LE(at + 10), file.readUInt32LE(at + 20), file.readUInt32LE(at + 24)];
    const [nameLength, extra, comment, start] = [file.readUInt16LE(at + 28), file.readUInt16LE(at + 30), file.readUInt16LE(at + 32), file.readUInt32LE(at + 42)];
    entries.set(file.toString('utf8', at + 46, at + 46 + nameLength), {
      size: full,
      read: () => {
        const from = start + 30 + file.readUInt16LE(start + 26) + file.readUInt16LE(start + 28);
        const data = file.subarray(from, from + size);
        return method === 8 ? zlib.inflateRawSync(data) : data;
      },
    });
    at += 46 + nameLength + extra + comment;
  }
  return entries;
};

// The manifest inside an .aab is a protobuf (aapt.pb.XmlNode)
const fields = (data) => {
  const found = [];
  let at = 0;
  const number = () => { let value = 0n; let shift = 0n; let byte; do { byte = data[at]; at += 1; value |= BigInt(byte & 127) << shift; shift += 7n; } while (byte & 128); return value; };
  while (at < data.length) {
    const key = Number(number());
    const kind = key & 7;
    if (kind === 0) found.push([key >> 3, Number(number())]);
    else if (kind === 2) { const size = Number(number()); found.push([key >> 3, data.subarray(at, at + size)]); at += size; }
    else at += kind === 1 ? 8 : 4;
  }
  return found;
};
const one = (list, id) => list.find(([key]) => key === id)?.[1];
const attribute = (data) => {
  const list = fields(data);
  const raw = one(list, 3)?.toString() || '';
  const item = one(list, 6);
  const simple = !raw && item && one(fields(item), 7);
  return [one(list, 2)?.toString(), simple ? String(fields(simple)[0]?.[1]) : raw];
};
const element = (node) => {
  const inside = one(fields(node), 1);
  if (!inside) return null;
  const list = fields(inside);
  return {
    name: one(list, 3)?.toString(),
    is: Object.fromEntries(list.filter(([id]) => id === 4).map(([, data]) => attribute(data))),
    children: list.filter(([id]) => id === 5).map(([, data]) => element(data)).filter(Boolean),
  };
};

// The smallest alignment of the loaded parts of a native library (ELF, 64 bit)
const alignment = (so) => {
  if (so.toString('latin1', 1, 4) !== 'ELF' || so[4] !== 2) return Infinity;
  const [table, size, count] = [Number(so.readBigUInt64LE(32)), so.readUInt16LE(54), so.readUInt16LE(56)];
  let smallest = Infinity;
  for (let i = 0; i < count; i += 1) if (so.readUInt32LE(table + i * size) === 1) smallest = Math.min(smallest, Number(so.readBigUInt64LE(table + i * size + 48)));
  return smallest;
};

export const checkAndroid = (zip) => {
  const manifestFile = zip.get('base/manifest/AndroidManifest.xml');
  if (!manifestFile) return [['bad', 'No Android manifest found. Google Play needs an .aab file (profile "production").']];
  const manifest = element(manifestFile.read());
  const all = (name) => manifest.children.filter((child) => child.name === name);
  const sdk = all('uses-sdk')[0]?.is || {};
  const app = all('application')[0]?.is || {};
  const wanted = [...all('uses-permission'), ...all('uses-permission-sdk-23')].map(({ is }) => is.name);
  const strange = wanted.filter((name) => !PERMISSIONS.includes(name) && !BADGES.test(name));
  const narrow = [...zip].filter(([name]) => /^[^/]+\/lib\/(arm64-v8a|x86_64)\/.+\.so$/.test(name)).filter(([, entry]) => alignment(entry.read()) < RULES.pageSize).map(([name]) => name.split('/').pop());
  const dex = [...zip].filter(([name]) => /\/dex\/.+\.dex$/.test(name)).reduce((sum, [, entry]) => sum + entry.size, 0) / 1048576;
  const yes = (good, text) => [good ? 'good' : 'bad', text];
  return [
    yes(manifest.is.package === RULES.appId, `Name of the app for the store: ${manifest.is.package}`),
    ['good', `Version ${manifest.is.versionName} (${manifest.is.versionCode})`],
    yes(Number(sdk.targetSdkVersion) >= RULES.targetSdk, `Made for Android API ${sdk.targetSdkVersion || '?'}; Google asks for ${RULES.targetSdk} or higher`),
    yes(!['true', '1'].includes(app.debuggable), 'Not a test build'),
    yes(strange.length === 0, strange.length ? `Permissions that the app does not need: ${strange.join(', ')}` : `Permissions: ${wanted.map((name) => name.split('.').pop()).join(', ')}`),
    yes(narrow.length === 0, narrow.length ? `Not ready for phones with 16 KB pages: ${[...new Set(narrow)].join(', ')}` : 'Ready for phones with 16 KB pages'),
    [dex > RULES.dexMb ? 'look' : 'good', `Android code: ${dex.toFixed(1)} MB${dex > RULES.dexMb ? '. From 15 February 2027 Google asks for R8 (smaller code) above 10 MB' : ''}`],
  ];
};

// Info.plist, as text or in Apple's binary form
export const readPlist = (data) => {
  if (data.toString('latin1', 0, 6) !== 'bplist') {
    return Object.fromEntries([...data.toString().matchAll(/<key>([^<]+)<\/key>\s*(?:<string>([^<]*)<\/string>|<(true|false)\/>)/g)].map(([, key, text, flag]) => [key, text ?? flag === 'true']));
  }
  const trailer = data.length - 32;
  const [offsetSize, refSize] = [data[trailer + 6], data[trailer + 7]];
  const [top, table] = [Number(data.readBigUInt64BE(trailer + 16)), Number(data.readBigUInt64BE(trailer + 24))];
  const object = (index) => {
    let at = data.readUIntBE(table + index * offsetSize, offsetSize);
    const [kind, low] = [data[at] >> 4, data[at] & 15];
    at += 1;
    let size = low;
    if (low === 15 && kind > 3) { const bytes = 1 << (data[at] & 15); size = data.readUIntBE(at + 1, bytes); at += 1 + bytes; }
    const ref = (i) => object(data.readUIntBE(at + i * refSize, refSize));
    if (kind === 0) return low === 9;
    if (kind === 5) return data.toString('latin1', at, at + size);
    if (kind === 6) return Buffer.from(data.subarray(at, at + size * 2)).swap16().toString('utf16le');
    if (kind === 10) return Array.from({ length: size }, (_, i) => ref(i));
    if (kind === 13) return Object.fromEntries(Array.from({ length: size }, (_, i) => [ref(i), ref(i + size)]));
    return null; // numbers, dates and data are not needed
  };
  return object(top);
};

export const checkIos = (zip) => {
  const name = [...zip.keys()].find((key) => /^Payload\/[^/]+\.app\/Info\.plist$/.test(key));
  if (!name) return [['bad', 'No Info.plist found. Apple needs an .ipa file (profile "production").']];
  const info = readPlist(zip.get(name).read());
  const reasons = Object.entries(info).filter(([key]) => /UsageDescription$/.test(key));
  const empty = reasons.filter(([, text]) => String(text).length < 20 || /\$\(|allow .* to access/i.test(text)).map(([key]) => key);
  const yes = (good, text) => [good ? 'good' : 'bad', text];
  return [
    yes(info.CFBundleIdentifier === RULES.appId, `Name of the app for the store: ${info.CFBundleIdentifier}`),
    ['good', `Version ${info.CFBundleShortVersionString} (${info.CFBundleVersion})`],
    yes(parseFloat(String(info.DTSDKName).replace('iphoneos', '')) >= RULES.iosSdk, `Built with ${info.DTSDKName || 'an unknown SDK'}; Apple asks for iOS ${RULES.iosSdk} or later`),
    yes(parseFloat(info.MinimumOSVersion) >= RULES.minIos, `Works from iOS ${info.MinimumOSVersion}; Apple asks for ${RULES.minIos} or later`),
    yes(empty.length === 0, empty.length ? `Permission texts that say nothing: ${empty.join(', ')}` : `Permission texts: ${reasons.map(([key]) => key.replace(/^NS|UsageDescription$/g, '')).join(', ') || 'none'}`),
    yes(zip.has(name.replace('Info.plist', 'PrivacyInfo.xcprivacy')), 'Privacy manifest (PrivacyInfo.xcprivacy) is inside'),
  ];
};

export const checkBuild = (path) => (/\.ipa$/i.test(path) ? checkIos : checkAndroid)(readZip(fs.readFileSync(path)));

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  if (!process.argv[2]) { console.log('Use: npm run check:build path/to/app.aab'); process.exit(1); }
  const results = checkBuild(process.argv[2]);
  results.forEach(([state, text]) => console.log(`${{ good: 'OK    ', bad: 'WRONG ', look: 'LOOK  ' }[state]}${text}`));
  process.exit(results.some(([state]) => state === 'bad') ? 1 : 0);
}
