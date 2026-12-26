// Version of this app, and whether it is too old
import appConfig from '../../app.json';

export const APP_VERSION = appConfig.expo.version;

// "1.9.0" is older than "1.10.0". A minimum that cannot be read never locks anybody out.
export const isOlder = (version, minimum) => {
  if (!/^\d+(\.\d+){0,2}$/.test(String(minimum || ''))) return false;
  const parts = (text) => [...String(text).split('.').map(Number), 0, 0].slice(0, 3);
  const [mine, needed] = [parts(version), parts(minimum)];
  const different = needed.findIndex((number, i) => number !== mine[i]);
  return different >= 0 && mine[different] < needed[different];
};
