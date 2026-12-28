// The copy of the real menu for the sample website (tools/staging/menu.js)
import { expect, it } from 'vitest';
import { cleanCopy } from '../../tools/staging/menu.js';

it('copies a product without its stored stars, and puts the wedding cake into its category', () => {
  expect(cleanCopy({ name: 'Donut', price: 90, category: 'donuts', rating: 4.9, reviewCount: 120 })).toEqual({ name: 'Donut', price: 90, category: 'donuts' });
  expect(cleanCopy({ name: 'Rose', category: 'weednig cakes' }).category).toBe('wedding cakes');
});
