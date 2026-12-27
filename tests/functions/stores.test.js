// What the stores refuse: wrong texts, missing notes in the settings, and a wrong build file
import fs from 'node:fs';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import reviews from '../../functions/reviews.js';
import { checkAndroid, checkIos, readZip } from '../../tools/stores/check-build.mjs';
import { adminDb, FieldValue, HttpsError } from '../fakes/functions.js';
import { getData, listData, resetFake, seed } from '../fakes/store.js';

const listing = JSON.parse(fs.readFileSync('store/listing.json', 'utf8'));
const { expo } = JSON.parse(fs.readFileSync('customer-app/app.json', 'utf8'));

describe('texts for the stores', () => {
  // support.google.com/googleplay/android-developer/answer/9859152 and developer.apple.com, 27 Dec 2026
  it.each([['name', 30], ['subtitle', 30], ['short', 80], ['promotional', 170], ['description', 4000], ['keywords', 100]])('%s has at most %i letters', (key, most) => {
    expect(listing[key].length).toBeGreaterThan(5);
    expect(Buffer.byteLength(listing[key])).toBeLessThanOrEqual(most);
  });
  it('makes no claims that the stores forbid', () => {
    const all = Object.values(listing).join('\n');
    expect(all).not.toMatch(/\bbest\b|#1|no\. ?1|number one|\btop\b|\bfree\b|discount|\d+% off|sale\b|download now|install now|editor|million|cheapest|halal|100%/i);
    expect(all).not.toMatch(/lorem|todo|xxx|example|placeholder/i);
    expect(all).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(all).not.toMatch(/foodpanda|cheetay|android|google|iphone|apple|instagram|whatsapp/i);
  });
});

describe('settings of the app', () => {
  it('gives Apple the reasons that the packages in the app give', () => {
    const known = JSON.stringify(expo.ios.privacyManifests);
    const files = ['@react-native-async-storage/async-storage', 'expo-application', 'expo-constants', 'expo-device', 'expo-file-system', 'expo-notifications'].map((name) => `customer-app/node_modules/${name}/ios/PrivacyInfo.xcprivacy`);
    const reasons = files.filter((file) => fs.existsSync(file)).flatMap((file) => fs.readFileSync(file, 'utf8').match(/NSPrivacyAccessedAPICategory\w+|[0-9A-F]{4}\.\d/g));
    for (const reason of new Set(reasons)) expect(known).toContain(reason);
  });
  it('never puts a finished build in front of customers by itself', () => {
    const { android } = JSON.parse(fs.readFileSync('customer-app/eas.json', 'utf8')).submit.production;
    expect(android).toEqual({ track: 'internal', releaseStatus: 'draft' });
  });
});

// Small imitations of an .aab and an .ipa
const zip = (files) => {
  const parts = []; const list = []; let at = 0;
  for (const [name, content] of Object.entries(files)) {
    const data = zlib.deflateRawSync(content);
    const head = Buffer.alloc(30); head.writeUInt32LE(0x04034b50); head.writeUInt16LE(name.length, 26);
    const line = Buffer.alloc(46); line.writeUInt32LE(0x02014b50); line.writeUInt16LE(8, 10); line.writeUInt32LE(data.length, 20); line.writeUInt32LE(content.length, 24); line.writeUInt16LE(name.length, 28); line.writeUInt32LE(at, 42);
    parts.push(head, Buffer.from(name), data); list.push(line, Buffer.from(name)); at += 30 + name.length + data.length;
  }
  const table = Buffer.concat(list); const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(at, 16);
  return readZip(Buffer.concat([...parts, table, end]));
};
const field = (id, data) => { const body = Buffer.from(data); const size = []; let n = body.length; do { size.push((n & 127) | (n > 127 ? 128 : 0)); n >>= 7; } while (n); return Buffer.concat([Buffer.from([(id << 3) | 2, ...size]), body]); };
const attr = ([name, value]) => field(4, Buffer.concat([field(2, name), typeof value === 'number' ? field(6, field(7, Buffer.from([6 << 3, value]))) : field(3, value)]));
const node = (name, is = {}, children = []) => field(1, Buffer.concat([field(3, name), ...Object.entries(is).map(attr), ...children.map((child) => field(5, child))]));
const library = (align) => { const so = Buffer.alloc(120); so.write('\x7fELF', 0, 'latin1'); so[4] = 2; so.writeBigUInt64LE(64n, 32); so.writeUInt16LE(56, 54); so.writeUInt16LE(1, 56); so.writeUInt32LE(1, 64); so.writeBigUInt64LE(BigInt(align), 112); return so; };
const aab = ({ target = 36, permissions = ['android.permission.CAMERA'], align = 16384 } = {}) => zip({
  'base/manifest/AndroidManifest.xml': node('manifest', { package: 'com.alizaybaking.app', versionName: '1.0.0', versionCode: '1' }, [node('uses-sdk', { targetSdkVersion: target }), ...permissions.map((name) => node('uses-permission', { name })), node('application')]),
  'base/lib/arm64-v8a/libapp.so': library(align), 'base/dex/classes.dex': Buffer.alloc(10),
});
const bad = (results) => results.filter(([state]) => state === 'bad').map(([, text]) => text).join('\n');

describe('the finished build file', () => {
  it('accepts a good one, and finds an old target, a needless permission and narrow libraries', () => {
    expect(bad(checkAndroid(aab()))).toBe('');
    expect(bad(checkAndroid(aab({ target: '36' })))).toBe('');
    expect(bad(checkAndroid(aab({ target: 35 })))).toMatch(/API 35/);
    expect(bad(checkAndroid(aab({ permissions: ['android.permission.READ_MEDIA_IMAGES'] })))).toMatch(/READ_MEDIA_IMAGES/);
    expect(bad(checkAndroid(aab({ align: 4096 })))).toMatch(/16 KB.*libapp\.so/);
  });
  it('looks into an iPhone build', () => {
    const plist = (sdk, reason) => Buffer.from(Object.entries({ CFBundleIdentifier: 'com.alizaybaking.app', DTSDKName: sdk, MinimumOSVersion: '16.4', NSCameraUsageDescription: reason }).map(([k, v]) => `<key>${k}</key><string>${v}</string>`).join(''));
    const ipa = (info) => zip({ 'Payload/App.app/Info.plist': info, 'Payload/App.app/PrivacyInfo.xcprivacy': Buffer.from('x') });
    expect(bad(checkIos(ipa(plist('iphoneos27.1', 'Take a picture of a design you would like.'))))).toBe('');
    expect(bad(checkIos(ipa(plist('iphoneos18.5', 'Allow $(PRODUCT_NAME) to access your camera'))))).toMatch(/iphoneos18\.5[\s\S]*NSCamera/);
    // Apple's binary form: { MinimumOSVersion: "9.0" }
    const words = [Buffer.concat([Buffer.from([0x5f, 0x10, 16]), Buffer.from('MinimumOSVersion')]), Buffer.concat([Buffer.from([0x53]), Buffer.from('9.0')])];
    const start = 8 + 3; const table = start + words[0].length + words[1].length;
    const tail = Buffer.alloc(32); tail[6] = 1; tail[7] = 1; tail.writeBigUInt64BE(3n, 8); tail.writeBigUInt64BE(BigInt(table), 24);
    const binary = Buffer.concat([Buffer.from('bplist00'), Buffer.from([0xd1, 1, 2]), ...words, Buffer.from([8, start, start + words[0].length]), tail]);
    expect(bad(checkIos(ipa(binary)))).toMatch(/Works from iOS 9\.0/);
  });
});

describe('reporting a review', () => {
  const { reportReview } = reviews.createReviewApi({ db: adminDb, FieldValue, HttpsError });
  const start = (review) => { resetFake(); seed({ 'reviews/r1': { userId: 'x', comment: 'rude', isApproved: true, status: 'Approved', ...review } }); };
  it('counts, tells the bakery once and hides nothing by itself', async () => {
    start();
    await reportReview({ reviewId: 'r1' });
    await reportReview({ reviewId: 'r1' });
    expect(getData('reviews/r1')).toMatchObject({ reports: 2, isApproved: true, comment: 'rude' });
    expect(listData('notifications').map(({ userId, type }) => [userId, type])).toEqual([['admin', 'review_report']]);
  });
  it('gives nothing away about a hidden review, and stops counting a flood', async () => {
    start({ isApproved: false });
    expect(await reportReview({ reviewId: 'r1' })).toEqual(await reportReview({ reviewId: 'gone' }));
    expect(getData('reviews/r1').reports).toBeUndefined();
    start({ reports: 50 });
    await reportReview({ reviewId: 'r1' });
    expect(getData('reviews/r1').reports).toBe(50);
  });
  it.each([undefined, {}, { reviewId: '../users/x' }, { reviewId: 5 }])('refuses %j', async (data) => { start(); await expect(reportReview(data)).rejects.toThrow(); });
});
