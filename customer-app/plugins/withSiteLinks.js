// Lets links to the website open the app. Works from the build on in which the website's
// address is set (EXPO_PUBLIC_SITE_URL in eas.json); until then nothing is added.
// The website confirms it with /.well-known/assetlinks.json and apple-app-site-association.
const PAGES = ['/product/', '/menu', '/account/orders'];

module.exports = (config) => {
  const address = process.env.EXPO_PUBLIC_SITE_URL;
  if (!address) return config;
  const { host, protocol } = new URL(address);
  if (protocol !== 'https:') throw new Error('EXPO_PUBLIC_SITE_URL must start with https://');
  config.ios = { ...config.ios, associatedDomains: [...(config.ios?.associatedDomains || []), `applinks:${host}`] };
  config.android = {
    ...config.android,
    intentFilters: [...(config.android?.intentFilters || []), {
      action: 'VIEW',
      autoVerify: true,
      data: PAGES.map((pathPrefix) => ({ scheme: 'https', host, pathPrefix })),
      category: ['BROWSABLE', 'DEFAULT'],
    }],
  };
  return config;
};
