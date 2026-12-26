// Tells phones that the bakery's app may open links of this website (docs/MOBILE_APP.md).
// Both values are public. Without them the files do not exist and links open the website.
import appConfig from '../../../customer-app/app.json';

const { android, ios } = appConfig.expo;

export const androidLinks = (prints) => {
  const list = String(prints || '').split(',').map((print) => print.trim().toUpperCase()).filter((print) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(print));
  return list.length === 0 ? null : [{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: android.package, sha256_cert_fingerprints: list },
  }];
};

export const appleLinks = (teamId) => (/^[A-Z0-9]{10}$/.test(String(teamId || '').trim()) ? {
  applinks: { details: [{ appIDs: [`${teamId.trim()}.${ios.bundleIdentifier}`], components: [{ '/': '/product/*' }, { '/': '/menu' }, { '/': '/account/orders*' }] }] },
} : null);

export const jsonOrNothing = (data) => (data ? Response.json(data) : new Response('Not found', { status: 404 }));
