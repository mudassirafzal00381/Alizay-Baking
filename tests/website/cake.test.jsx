// @vitest-environment jsdom
// The cake that a visitor puts together on the first page, and its way into the custom cake form
import { existsSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CakeMaker from '../../website/src/components/CakeMaker.js';
import { COLOURS } from '../../website/src/components/CakeDrawing.js';
import CustomCakeForm from '../../website/src/components/CustomCakeForm.js';
import { linesOf, sizeOf } from '../../website/src/lib/lettering.js';
import { cakeDraft } from '../../website/src/lib/client/cakeDraft.js';

vi.mock('../../website/node_modules/next/link.js', () => ({ default: ({ href, children, onClick }) => <a href={href} onClick={(event) => { event.preventDefault(); onClick?.(event); }}>{children}</a> }));
vi.mock('../../website/node_modules/next/image.js', () => ({ default: ({ src, alt }) => <img src={src} alt={alt} /> }));
vi.mock('../../website/node_modules/next/navigation.js', () => ({ useRouter: () => ({ push: () => {} }) }));
vi.mock('../../website/src/lib/client/server', () => ({ submitOnce: async () => ({}), askServer: async () => ({}) }));
vi.mock('../../website/src/lib/client/session', () => ({ useSession: () => ({ status: 'in', user: { uid: 'u1' }, profile: { name: 'Sara' } }) }));

const RULES = { showEstimate: true, customPricingTiers: [{ name: 'Cream', price: 1000 }, { name: 'Fondant', price: 1500 }] };
const make = () => {
  render(<CakeMaker rules={RULES} />);
  fireEvent.change(screen.getByLabelText('Words on the cake'), { target: { value: 'Salgirah Mubarak' } });
  ['Blue', 'Two', 'Roses'].forEach((name) => fireEvent.click(screen.getByRole('button', { name })));
};
const set = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const estimate = () => document.querySelector('.estimate').textContent;
beforeEach(() => { cleanup(); cakeDraft.write(undefined); window.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {}; });

describe('the cake maker', () => {
  it('shows the words and the choices', () => {
    make();
    expect(screen.getByRole('img').querySelector('text').textContent).toBe('Salgirah Mubarak');
    expect(screen.getByRole('img').getAttribute('aria-label')).toMatch(/2 tiers, vanilla sponge, blue icing, roses on top/);
    expect(screen.getByRole('button', { name: 'Blue' }).getAttribute('aria-pressed')).toBe('true');
  });
  it('counts again when the tiers or the guests change', () => {
    make();
    expect(estimate()).toMatch(/6 lb in 2 tiers.*PKR 6,000 to 9,000.*Estimate - final price confirmed before baking/);
    fireEvent.click(screen.getByRole('button', { name: 'Three' }));
    expect(estimate()).toMatch(/12 lb in 3 tiers.*PKR 12,000 to 18,000/);
    set('Guests', '9');
    expect(estimate()).toMatch(/2 lb in 1 tier,/);
    set('Finish', 'Fondant');
    expect(estimate()).toContain('PKR 3,000');
    set('Guests', '200');
    expect(screen.getByRole('button', { name: 'Four' }).getAttribute('aria-pressed')).toBe('true');
  });
  it('gives every choice to the form, without the words in the address', () => {
    make();
    set('Guests', '35');
    fireEvent.click(screen.getByRole('button', { name: 'Three' }));
    const date = screen.getByLabelText('Date').max;
    set('Date', date);
    set('Finish', 'Fondant');
    const link = screen.getByRole('link', { name: 'Ask for this cake' });
    expect(link.getAttribute('href')).toBe('/custom-cake');
    fireEvent.click(link);
    cleanup();
    render(<CustomCakeForm questions={[{ name: 'Birthday Cakes', fields: [] }]} rules={RULES} />);
    const value = (label) => screen.getByLabelText(label).value;
    const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(value('Date')).toBe(date);
    set('Occasion', 'Birthday'); set('Time', screen.getByLabelText('Time').options[1].value); next();
    expect([value('How many guests?'), value('Weight in lb')]).toEqual(['35', '12']);
    expect(screen.getByRole('radio', { name: /^3 tiers/ }).checked).toBe(true);
    next();
    expect(['Flavour', 'Finish', 'Colours (optional)', 'On top (optional)', 'Words on the cake (optional)'].map(value)).toEqual(['Vanilla', 'Fondant', 'Blue icing', 'Roses', 'Salgirah Mubarak']);
  });
});

describe('the words on the photo of a real cake', () => {
  const written = () => [...document.querySelectorAll('.stage p > span')].map((line) => line.textContent.replaceAll('\u00a0', ' '));
  const photo = () => [...document.querySelectorAll('.stage img')].pop().getAttribute('src');
  it('shows what the visitor types, on a cake in the chosen icing', () => {
    make();
    expect(written().join(' ')).toBe('Salgirah Mubarak');
    expect(photo()).toBe('/cakes/cake-blue.webp');
    fireEvent.click(screen.getByRole('button', { name: 'White' }));
    expect(photo()).toBe('/cakes/cake-white.webp');
    set('Words on the cake', '  ');
    expect(written()).toEqual([]);
  });
  it('has a picture for every icing', () => {
    render(<CakeMaker rules={RULES} />);
    COLOURS.forEach(([name]) => {
      fireEvent.click(within(screen.getByRole('group', { name: 'Icing' })).getByRole('button', { name }));
      expect(existsSync(`website/public${photo()}`)).toBe(true);
      expect(photo()).toContain(name.toLowerCase());
    });
  });
  it('says it only once to a screen reader', () => {
    make();
    expect(document.querySelector('.written').getAttribute('aria-hidden')).toBe('true');
    expect(screen.getAllByRole('img')).toHaveLength(1);
  });
  it('keeps long words on the cake, and joined Urdu letters together', () => {
    ['Happy Birthday', 'A', 'WWWWWWWWWWWWWWWWWWWWWWWWWW', 'a b c d e f g h i j k l m', 'Happy 50th Birthday Abbuji'].forEach((words) => {
      const lines = linesOf(words);
      expect(lines.length).toBeLessThanOrEqual(3);
      expect(lines.map((line) => line.join('')).join(' ').replaceAll('\u00a0', ' ')).toBe(words);
      expect(sizeOf(lines) * Math.max(...lines.map((line) => line.length))).toBeLessThanOrEqual(78.2);
    });
    expect(linesOf('\u0633\u0627\u0644\u06af\u0631\u06c1 \u0645\u0628\u0627\u0631\u06a9').every((line) => line.length === 1)).toBe(true);
  });
});
