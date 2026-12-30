// @vitest-environment jsdom
// Stage 7 on the website: areas, time slots, preparation time, the map button and counting
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { priceCart } from '../../website/src/lib/client/cart.js';
import { countStep } from '../../website/src/lib/client/steps.js';
import { deliveryAreas } from '../../website/src/lib/contact.js';
import { timeChoices } from '../../website/src/lib/slots.js';
import PlaceFields from '../../website/src/components/PlaceFields.js';
import { readMapLink } from '../../customer-app/src/utils/delivery.js';

const RULES = {
  openTime: '09:00', closeTime: '12:00',
  deliveryZones: [{ name: 'Saddar', fee: 100, freeAbove: 0 }, { name: 'Bahria', fee: 300, freeAbove: 5000 }],
  deliverySlots: [{ from: '10:00', to: '13:00', limit: 2 }, { from: '16:00', to: '19:00', limit: 0 }],
};
const now = new Date('2026-12-27T06:00:00Z'); // 11:00 in Pakistan
const notes = (...args) => timeChoices(...args, now).map(({ value, note }) => [value, note]);

describe('times', () => {
  it('are the slots of the bakery, without full, past and too early ones', () => {
    expect(notes(RULES, { value: '2026-12-27', today: true }, 0, [])).toEqual([['10:00-13:00', 'over'], ['16:00-19:00', '']]);
    expect(notes(RULES, { value: '2026-12-28' }, 24, ['16:00-19:00'])).toEqual([['10:00-13:00', 'too soon'], ['16:00-19:00', 'full']]);
  });
  it('are the open hours when there are no slots', () => {
    expect(notes({ ...RULES, deliverySlots: [] }, { value: '2026-12-28' }, 23.5, [])).toEqual([['9:00 AM - 10:00 AM', 'too soon'], ['10:00 AM - 11:00 AM', 'too soon'], ['11:00 AM - 12:00 PM', '']].map(([value, note], i) => [value, i === 2 ? note : 'too soon']));
  });
});

it('takes the charge of the area, and says when it is not known yet', () => {
  const menu = { cake: { basePrice: 2500, discount: 0, priceUnit: 'lb', inStock: true } };
  const cart = [{ productId: 'cake', quantity: 2, customization: { size: '1lb' } }];
  const price = (...args) => { const { deliveryFee, areaMissing, total } = priceCart(cart, menu, ...args); return [deliveryFee, areaMissing, total]; };
  expect(price('delivery', RULES, '')).toEqual([0, true, 5000]);
  expect(price('delivery', RULES, 'Saddar')).toEqual([100, false, 5100]);
  expect(price('delivery', RULES, 'Bahria')).toEqual([0, false, 5000]);
  expect(price('pickup', RULES, '')).toEqual([0, false, 5000]);
  expect(deliveryAreas({ ...RULES, deliveryAreas: 'Old' })).toEqual(['Saddar', 'Bahria']);
});

it('makes a pin that the server accepts, only after a tap', () => {
  const onMapLink = vi.fn();
  const getCurrentPosition = vi.fn((done) => done({ coords: { latitude: 33.5973, longitude: 73.0479, accuracy: 12 } }));
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } });
  render(<PlaceFields landmark="" mapLink="" onLandmark={() => {}} onMapLink={onMapLink} />);
  expect(getCurrentPosition).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText(/place where I am/));
  const link = onMapLink.mock.calls[0][0];
  expect(readMapLink(link)).toBe(link);
  vi.unstubAllGlobals();
});

describe('counting visits', () => {
  let sent;
  beforeEach(() => {
    sent = [];
    process.env.SHOP_DATABASE = 'local';
    sessionStorage.clear();
    window.history.replaceState(null, '', '/?utm_source=ig&utm_campaign=eid');
    vi.stubGlobal('fetch', async (url, options) => { sent.push([url, options]); return new Response('{}'); });
  });
  it('sends each step once, and nothing about the visitor', () => {
    countStep('visit');
    countStep('visit');
    expect(sent).toHaveLength(1);
    expect(sent[0][0]).toMatch(/\/countStep$/);
    expect(JSON.parse(sent[0][1].body)).toEqual({ data: { step: 'visit', platform: 'website', place: 'instagram' } });
    expect(sent[0][1].credentials).toBe('omit');
  });
  it('does not count who asks not to be followed', () => {
    Object.defineProperty(window.navigator, 'globalPrivacyControl', { value: true, configurable: true });
    countStep('visit');
    expect(sent).toHaveLength(0);
    delete window.navigator.globalPrivacyControl;
  });
});
