// Decides where an order came from. The answer comes from App Check, which proves with
// Google Play, Apple or the website's domain which app is calling. A text sent by the
// customer's phone or browser can be changed, so it is never used as the source.

// Firebase app IDs of the customer website (Firebase Console > Project settings).
// The admin panel's ID must not be here. Add the website's ID in Stage 3.
const WEBSITE_APP_IDS = [
  '1:000000000000:web:demo-website', // only exists in the emulator
];

const PLATFORMS = ['website', 'android', 'ios'];
const CHANNELS = ['whatsapp', 'phone', 'walk_in'];

// `appId` was checked by Firebase. IDs look like 1:248332314974:android:0a1b2c
const sourceOfApp = (appId) => {
  if (!appId) return null;
  if (WEBSITE_APP_IDS.includes(appId)) return 'website';
  const platform = String(appId).split(':')[2];
  return platform === 'android' || platform === 'ios' ? platform : null;
};

// `client` is what the app says about itself. Without App Check it is kept only as a
// hint ("Android, not verified") and never counted as a real source.
const describeSource = (appId, client = {}) => {
  const verified = sourceOfApp(appId);
  if (verified) return { source: verified };
  return {
    source: 'unverified',
    ...(PLATFORMS.includes(client.platform) ? { claimedPlatform: client.platform } : {}),
  };
};

module.exports = { CHANNELS, WEBSITE_APP_IDS, sourceOfApp, describeSource };
