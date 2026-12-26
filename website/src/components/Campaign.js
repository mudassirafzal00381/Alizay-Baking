'use client';
// Remembers for this visit which advert or post brought the customer (utm_... in the link),
// so that the bakery sees it with the order.
import { useEffect } from 'react';

const KEY = 'alizay_campaign';
const NAMES = ['source', 'medium', 'campaign', 'term', 'content'];

export const readCampaign = () => {
  try { return JSON.parse(window.sessionStorage.getItem(KEY)) || undefined; } catch { return undefined; }
};
const Campaign = () => {
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const found = Object.fromEntries(NAMES.map((name) => [name, (query.get(`utm_${name}`) || '').slice(0, 200)]).filter(([, value]) => value));
    if (Object.keys(found).length === 0) return;
    try { window.sessionStorage.setItem(KEY, JSON.stringify(found)); } catch { /* not important */ }
  }, []);
  return null;
};
export default Campaign;
