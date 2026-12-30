// The copy of the real menu for the sample website (tools/staging/menu.js)
import { expect, it } from 'vitest';
import { cleanCopy } from '../../tools/staging/menu.js';
import { getItemTotal } from '../../customer-app/src/utils/pricing.js';

it('copies a product without its stored stars, and puts the wedding cake into its category', () => {
  expect(cleanCopy({ name: 'Donut', price: 90, category: 'donuts', rating: 4.9, reviewCount: 120 })).toEqual({ name: 'Donut', price: 90, category: 'Donuts', priceUnit: 'piece', hasPhoto: false });
  expect(cleanCopy({ name: 'Rose', category: 'weednig cakes' }).category).toBe('Wedding Cakes');
});

it('shows a cake that costs 2,800 for two pounds at its price per pound', () => {
  const copy = cleanCopy({ name: 'Fudge', category: 'Chocolate Cake', price: 2800, description: 'Rich fudge.(2 pounds)' });
  expect(copy).toMatchObject({ name: 'Fudge', category: 'Chocolate Cake', price: 1400, description: 'Rich fudge.', priceUnit: 'lb' });
  expect(getItemTotal({ productPrice: copy.price, quantity: 1, sizeMultiplier: 2 })).toBe(2800);
  expect(cleanCopy({ category: 'Cookies', price: 2800 }).price).toBe(2800); // sold by the piece
  expect(cleanCopy({ category: 'Vanilla Cake', price: 1400 }).price).toBe(1400);
});
