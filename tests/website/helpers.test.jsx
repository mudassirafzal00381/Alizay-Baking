// @vitest-environment jsdom
// Dates, contact links and facts for Google on the website, and what it keeps in the browser.
import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deliveryAreas, international, openingTimes, whatsappLink } from '../../website/src/lib/contact.js';
import { bakeryData, productData } from '../../website/src/lib/data.js';
import { androidLinks, appleLinks, jsonOrNothing } from '../../website/src/lib/appLinks.js';
import { idInPath, productPath } from '../../website/src/lib/format.js';
import { dayChoices, hourChoices } from '../../website/src/lib/slots.js';
import { typedTimeProblem } from '../../customer-app/src/utils/delivery.js';
import { addToCart, readCart, setQuantity } from '../../website/src/lib/client/cart.js';
import Footer from '../../website/src/components/Footer.js';
import TestBanner from '../../website/src/components/TestBanner.js';
import Money from '../../website/src/components/Money.js';
import Facts from '../../website/src/components/Facts.js';

// Next.js brings its own React, which cannot be mixed with the one of the tests
vi.mock('../../website/node_modules/next/link.js', () => ({ default: ({ prefetch: _, ...rest }) => <a {...rest} /> }));
beforeEach(() => localStorage.clear());

describe('links that open the app', () => {
  const print = Array(32).fill('ab').join(':');
  it('are switched on only with real values', () => {
    expect(androidLinks('')).toBeNull();
    expect(androidLinks('something')).toBeNull();
    expect(androidLinks(`${print}, x`)[0].target).toEqual({ namespace: 'android_app', package_name: 'com.alizaybaking.app', sha256_cert_fingerprints: [print.toUpperCase()] });
    expect(appleLinks(undefined)).toBeNull();
    expect(appleLinks('ABCDE12345').applinks.details[0].appIDs).toEqual(['ABCDE12345.com.alizaybaking.app']);
    expect(jsonOrNothing(null).status).toBe(404);
  });
});

describe('the money of an order', () => {
  const text = (order) => render(<dl><Money order={{ totalAmount: 5000, status: 'confirmed', ...order }} /></dl>).container.textContent;
  it('never asks for cash on a cancelled order, and shows what was given back', () => {
    expect(text({})).toMatch(/^To pay in cash.*5,000$/);
    expect(text({ advancePaid: 2000 })).toMatch(/Advance paid.*2,000.*To pay in cash.*3,000/);
    expect(text({ status: 'cancelled', refunded: 2000 })).toMatch(/Advance paid.*2,000.*Given back to you.*2,000/);
    expect(text({ status: 'cancelled', refunded: 2000 })).not.toContain('To pay in cash');
  });
});

describe('day and hour', () => {
  // 20:30 on 26 December in London and New York is already 27 December in Pakistan
  const late = new Date('2026-12-26T20:30:00Z');

  it('uses the bakery\'s date, wherever the customer is', () => {
    expect(dayChoices(2, 0, late).map(({ value, today }) => [value, today])).toEqual([['2026-12-27', true], ['2026-12-28', false]]);
    expect(dayChoices(1, 1, late)[0].value).toBe('2026-12-28');
  });

  it('offers only hours when the bakery is open and that have not started', () => {
    const settings = { openTime: '09:00', closeTime: '12:00' };
    expect(hourChoices(settings, false, late)).toEqual(['9:00 AM - 10:00 AM', '10:00 AM - 11:00 AM', '11:00 AM - 12:00 PM']);
    expect(hourChoices(settings, true, new Date('2026-12-26T05:30:00Z'))).toEqual(['11:00 AM - 12:00 PM']); // 10:30 there
    expect(hourChoices(settings, true, new Date('2026-12-26T09:00:00Z'))).toEqual([]);
  });

  it('offers no hour that the server refuses, for all opening times', () => {
    for (const [openTime, closeTime] of [['09:00', '21:00'], ['09:30', '20:30'], ['16:00', '02:00'], ['10:00', '00:00']]) {
      const hours = hourChoices({ openTime, closeTime }, false, late);
      expect(hours.length).toBeGreaterThan(5);
      hours.forEach((hour) => expect(typedTimeProblem({ openTime, closeTime }, '2026-12-29', hour, late), hour).toBe(''));
    }
  });
});

it('writes phone numbers the way WhatsApp needs them', () => {
  expect(international('0300-1234567')).toBe('923001234567');
  expect(international('+92 300 1234567')).toBe('923001234567');
  expect(whatsappLink({ whatsapp: '03001234567' }, 'a & b')).toBe('https://wa.me/923001234567?text=a%20%26%20b');
  expect(whatsappLink({})).toBe('');
  expect(openingTimes({ openTime: '09:00', closeTime: '21:30' })).toBe('9:00 AM to 9:30 PM, every day');
  expect(openingTimes({ openTime: 'x' })).toBe('');
  expect(deliveryAreas({ deliveryAreas: 'Gulberg\n DHA ,\n' })).toEqual(['Gulberg', 'DHA']);
});

it('finds a product again from its address, whatever its name and id are', () => {
  for (const id of ['abc--def', 'A1b2', 'x-y']) {
    expect(idInPath(productPath({ id, name: 'Rose & "Oud" -- Cake / 2' }).split('/').at(-1))).toBe(id);
  }
});

it('says that it is a test only on this computer, not on the online sample or the real website', () => {
  expect(render(<TestBanner database="staging" />).container.textContent).toBe('');
  expect(render(<TestBanner database="local" />).container.textContent).toBe('Test database (local)');
  expect(render(<TestBanner database="production" />).container.textContent).toBe('');
});

it('invites to the app only when it is in a store', () => {
  const none = render(<Footer settings={{ storeName: 'Alizay Baking', playStoreLink: 'soon' }} />);
  expect(none.container.textContent).not.toMatch(/Get the app/);
  none.unmount();
  const { getByLabelText } = render(<Footer settings={{ storeName: 'Alizay Baking', playStoreLink: 'https://play.google.com/store/apps/details?id=com.alizaybaking.app' }} />);
  expect([...getByLabelText('Get the app').querySelectorAll('a')].map((link) => link.textContent)).toEqual(['Google Play']);
});

describe('facts for Google', () => {
  it('claims nothing that is not in the settings', () => {
    const facts = JSON.stringify(bakeryData({ storeName: 'Alizay Baking' }));
    expect(facts).not.toMatch(/telephone|address"|openingHours|rating|undefined/i);
    expect(productData({ id: 'a', name: 'Cake', price: 900, priceUnit: 'lb', inStock: false, photo: '/p' }).offers).toMatchObject({ price: 900, priceCurrency: 'PKR', availability: 'https://schema.org/OutOfStock' });
  });

  it('a product name cannot break out into the page', () => {
    const { container } = render(<Facts data={{ name: '</script><img src=x onerror=alert(1)>' }} />);
    expect(container.innerHTML).not.toContain('</script><img');
    expect(JSON.parse(container.querySelector('script').textContent).name).toBe('</script><img src=x onerror=alert(1)>');
  });
});

it('keeps the cart, joins the same choice, and survives damaged data', () => {
  const line = { productId: 'cake', name: 'Cake', quantity: 1, customization: { size: '1lb' } };
  addToCart(line);
  addToCart(line);
  addToCart({ ...line, customization: { size: '2lb' } });
  expect(readCart().map((item) => item.quantity)).toEqual([2, 1]);
  setQuantity(readCart()[0].lineId, 0);
  expect(readCart()).toHaveLength(1);
  localStorage.setItem('alizay_cart', '{broken');
  expect(readCart()).toEqual([]);
  localStorage.setItem('alizay_cart', '[null,{"productId":5},{"productId":"a","quantity":-1}]');
  expect(readCart()).toEqual([]);
});
