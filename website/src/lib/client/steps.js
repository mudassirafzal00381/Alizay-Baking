'use client';
// Counts a visit, a product page, the cart and the checkout, once per visit. No name, number,
// cookie or device is sent, only the step and the kind of link that brought the visitor
// (functions/visits.js). Firebase is not loaded for this. Who asks not to be followed is not counted.
import { chooseProject, FUNCTIONS_REGION, PORTS } from '../../../../customer-app/src/firebase/environments.js';
import { placeOf } from '../../../../customer-app/src/utils/places.js';
import { readCampaign } from '../../components/Campaign';

const address = () => {
  const database = process.env.SHOP_DATABASE;
  const { projectId } = chooseProject(database);
  return database === 'local'
    ? `http://${window.location.hostname}:${PORTS.functions}/${projectId}/${FUNCTIONS_REGION}/countStep`
    : `https://${FUNCTIONS_REGION}-${projectId}.cloudfunctions.net/countStep`;
};

export const countStep = (step) => {
  if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
  const key = `alizay_counted_${step}`;
  try {
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, '1');
  } catch { return; } // otherwise every page would count again
  const source = new URLSearchParams(window.location.search).get('utm_source') || readCampaign()?.source;
  fetch(address(), {
    method: 'POST', keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: { step, platform: 'website', place: placeOf(source) } }),
  }).catch(() => {});
};
