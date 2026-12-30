// @vitest-environment jsdom
// Contact, questions, delivery and the policies say the same thing, whatever the owner has in Settings.
import { readFile } from 'node:fs/promises';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sharedQuestions, shopMapLink } from '../../customer-app/src/utils/shopFacts.js';
import { deliveryWords } from '../../customer-app/src/utils/shopWords.js';
import Contact from '../../website/src/app/contact/page.js';
import Delivery from '../../website/src/app/delivery/page.js';
import Faq from '../../website/src/app/faq/page.js';
import Privacy from '../../website/src/app/privacy/page.js';
import Refunds from '../../website/src/app/refunds/page.js';
import Terms from '../../website/src/app/terms/page.js';

vi.mock('../../website/node_modules/next/link.js', () => ({ default: ({ prefetch: _, ...rest }) => <a {...rest} /> }));
const shop = vi.hoisted(() => ({ settings: {} }));
vi.mock('../../website/src/lib/shop.js', async (load) => ({ ...await load(), getShop: async () => ({ settings: shop.settings, products: [] }) }));

const SAVED = {
  phone: '03001234567', whatsapp: '03007654321', email: 'shop@example.test', address: 'Example Chowk, Muzaffargarh', openTime: '09:00', closeTime: '21:00',
  instagram: 'https://www.instagram.com/example', paymentAccounts: 'Example Bank PK00SECRET',
};
const PAGES = { Contact, Delivery, Faq, Privacy, Refunds, Terms };
const read = async (Page) => { cleanup(); return render(await Page()).container.textContent; };
const readAll = async () => Object.fromEntries(await Object.entries(PAGES).reduce(async (before, [name, Page]) => [...await before, [name, await read(Page)]], []));
beforeEach(() => { shop.settings = SAVED; });

describe('the same facts on every page', () => {
  it('has one delivery charge, cancelling rule and deposit', async () => {
    const pages = await readAll();
    for (const name of ['Delivery', 'Faq', 'Terms']) {
      expect(pages[name], name).toContain('PKR 300');
      expect(pages[name], name).toContain('Muzaffargarh');
      expect(pages[name], name).toContain('24 hours');
      expect(pages[name], name).toContain('3 days');
    }
    for (const name of ['Faq', 'Terms', 'Refunds']) {
      expect(pages[name], name).toContain('You can cancel until we have confirmed your order.');
      expect(pages[name], name).toContain('until 12 hours before');
      expect(pages[name], name).toContain('50% of the total in advance');
      expect(pages[name], name).toContain('An advance is not paid back after we have confirmed the order.');
    }
    for (const name of ['Terms', 'Refunds', 'Privacy']) expect(pages[name], name).toContain('In force from 1 January 2027');
    for (const [name, text] of Object.entries(pages)) expect(text, name).not.toMatch(/PKR 150|3,000|undefined|NaN|\[object/);
  });

  it('follows Settings on all of them', async () => {
    shop.settings = { ...SAVED, deliveryFee: 250, deliveryFreeAbove: 5000, defaultLeadHours: 48, advancePercent: 30, replyFrom: '09:00', replyTo: '20:00' };
    const pages = await readAll();
    for (const name of ['Delivery', 'Faq', 'Terms']) expect(pages[name], name).toMatch(/PKR 250.*PKR 5,000/s);
    for (const name of ['Faq', 'Terms', 'Refunds']) expect(pages[name], name).toContain('30% of the total');
    expect(pages.Contact).toContain('9:00 AM to 8:00 PM');
  });

  it('promises no deposit rule when the owner asks for none', async () => {
    shop.settings = { ...SAVED, advancePercent: 0 };
    const pages = await readAll();
    for (const name of ['Faq', 'Terms', 'Refunds']) expect(pages[name], name).not.toMatch(/in advance\.|payment account ourselves/);
  });

  it('shows no payment account, and never says that it is on the website', async () => {
    for (const [name, text] of Object.entries(await readAll())) {
      expect(text, name).not.toContain('PK00SECRET');
      expect(text, name).not.toMatch(/accounts? (is|are) (listed|on)|only to (these|the) accounts/i);
    }
  });

  it('gives the answers that customers ask for', () => {
    const all = sharedQuestions(SAVED).map(({ q, a }) => `${q} ${a}`).join('\n');
    for (const words of [/4 to 6 people/, /Fondant or cream/, /eggless/, /do not offer tastings/, /do not set it up/, /2 to 3 days ahead/, /fridge/, /OTP or PIN/]) expect(all).toMatch(words);
  });

  it('is used by the app too', async () => {
    const app = (file) => readFile(`customer-app/src/screens/${file}`, 'utf8');
    expect(await app('misc/FAQScreen.js')).toContain('...sharedQuestions(settings)');
    for (const word of ['CANCEL_WORDS', 'CHANGE_WORDS', 'deliveryWords(settings)', 'whereWords(settings)']) expect(await app('misc/TermsScreen.js')).toContain(`{${word}`);
  });
});

describe('delivery table', () => {
  const rows = () => screen.getAllByRole('row').map((row) => [...row.children].map((cell) => cell.textContent));
  it('shows one place, or the areas of the owner', async () => {
    await read(Delivery);
    expect(rows()).toEqual([['Where', 'Charge', 'Minimum order', 'Time'], ['Muzaffargarh, everywhere', 'PKR 300', 'None', '9:00 AM to 9:00 PM'], ['You collect it from the bakery', 'Free', 'None', '9:00 AM to 9:00 PM']]);
    shop.settings = { ...SAVED, deliveryZones: [{ name: 'City', fee: 200, freeAbove: 0 }, { name: 'Village', fee: 400, freeAbove: 9000 }] };
    await read(Delivery);
    expect(rows().slice(1, 3).map((row) => row.slice(0, 2))).toEqual([['City', 'PKR 200'], ['Village', 'PKR 400, free from PKR 9,000']]);
    expect(deliveryWords(SAVED)).toBe('Delivery is PKR 300.');
  });
});

describe('contact page', () => {
  it('says which number is for what, and where the bakery is', async () => {
    const text = await read(Contact);
    expect(text).toMatch(/WhatsApp03007654321Fastest reply: WhatsAppPhone calls03001234567We answer8:00 AM to 10:00 PM, every day/);
    expect(screen.getByRole('link', { name: 'Open in Google Maps' }).href).toBe('https://www.google.com/maps/search/?api=1&query=Example%20Chowk%2C%20Muzaffargarh');
    expect(shopMapLink({ mapsLink: 'https://maps.app.goo.gl/x', address: 'A' })).toBe('https://maps.app.goo.gl/x');
    expect(shopMapLink({ mapsLink: 'javascript:alert(1)' })).toBe('');
    expect(screen.getByRole('link', { name: 'Instagram' }).href).toBe(SAVED.instagram);
  });

  it('opens WhatsApp with the message, only when it is complete', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    await read(Contact);
    fireEvent.click(screen.getByRole('button', { name: 'Send on WhatsApp' }));
    expect(open).not.toHaveBeenCalled();
    expect(screen.getByText('Please enter your name.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: ' Sara ' } });
    fireEvent.change(screen.getByLabelText('Order number (optional)'), { target: { value: 'AB-1001' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Is it ready & boxed?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send on WhatsApp' }));
    const link = new URL(open.mock.calls[0][0]);
    expect(link.origin + link.pathname).toBe('https://wa.me/923007654321');
    expect(link.searchParams.get('text')).toBe('Assalam o Alaikum,\nIs it ready & boxed?\n\nAbout: A question\nOrder number: AB-1001\nName: Sara');
  });

  it('has no form when there is nowhere to send it', async () => {
    shop.settings = {};
    await read(Contact);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
