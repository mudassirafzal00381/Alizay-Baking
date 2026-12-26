import { describe, expect, it } from 'vitest';
import { calculateCartTotals, getItemTotal, getMultiplier, isCake, toNumber } from '../../customer-app/src/utils/pricing';
import { isInStock } from '../../customer-app/src/utils/stock';
import { normalizePhone } from '../../customer-app/src/utils/validation';
import { buildDateOptions, formatTimeAgo, toLocalDateString } from '../../customer-app/src/utils/date';
import { cleanFields, getFallbackKey } from '../../customer-app/src/utils/builder';
import { getRequestChoices, summarizeRequest } from '../../customer-app/src/utils/customRequest';
import { MAX_IMAGE_CHARS, prepareImage } from '../../customer-app/src/utils/image';
import { formatStatus } from '../../customer-app/src/constants/orderConstants';
import { control as resizer } from '../stubs/expo-image-manipulator.js';

describe('prices', () => {
  it('treats cupcakes and "cup cakes" as single items, not cakes sold per pound', () => {
    expect(isCake('Wedding Cakes')).toBe(true);
    expect(isCake('Cupcakes')).toBe(false);
    expect(isCake('Cup Cake')).toBe(false);
    expect(isCake(undefined)).toBe(false);
  });
  it('survives missing and broken prices', () => {
    expect(toNumber(undefined)).toBe(0);
    expect(toNumber('abc')).toBe(0);
    expect(getItemTotal({ quantity: 2 })).toBe(0);
    expect(getMultiplier(null)).toBe(1);
  });
  it('charges delivery below PKR 3,000 only', () => {
    const totals = (productPrice) => calculateCartTotals([{ productPrice, quantity: 1 }]);
    expect(totals(2999)).toMatchObject({ deliveryFee: 150, total: 3149 });
    expect(totals(3000)).toMatchObject({ deliveryFee: 0, total: 3000 });
    expect(calculateCartTotals([])).toMatchObject({ deliveryFee: 0, total: 0 });
  });
  it('makes the shown lines add up to the subtotal', () => {
    const items = [1, 2, 3].map(() => ({ productPrice: 99, discount: 5, quantity: 1 }));
    expect(calculateCartTotals(items).subtotal).toBe(items.reduce((s, i) => s + getItemTotal(i), 0));
  });
});

describe('stock', () => {
  it.each([
    [{ stock: 0 }, false], [{ stock: 5 }, true], [{ stock: '0' }, false], [{ isAvailable: true }, true],
    [{ isAvailable: false, stock: 5 }, false], [{}, true], [null, false],
  ])('%o -> %s', (product, expected) => expect(isInStock(product)).toBe(expected));
});

describe('phone numbers', () => {
  it.each(['03001234567', '0300-1234567', '+92 300 1234567', '923001234567', '00923001234567', ' 0300 1234567 '])(
    'accepts %s', (phone) => expect(normalizePhone(phone)).toBe('03001234567'));
  it.each(['', null, 'abcdefghijk', '0300123456', '030012345678', '04212345678', '0300abc4567', '-----------'])(
    'rejects %s', (phone) => expect(normalizePhone(phone)).toBeNull());
});

describe('dates', () => {
  it('uses the local day just after midnight in Pakistan, when UTC is still on yesterday', () => {
    const now = new Date(2026, 2, 10, 1, 30);
    expect(now.toISOString().startsWith('2026-03-09')).toBe(true);
    expect(toLocalDateString(now)).toBe('2026-03-10');
    expect(buildDateOptions(2, now).map((d) => d.fullDate)).toEqual(['2026-03-10', '2026-03-11']);
  });
  it('writes readable ages', () => {
    const now = new Date(2026, 2, 20, 12);
    const ago = (minutes) => formatTimeAgo(new Date(now - minutes * 60000), now);
    expect(ago(0)).toBe('Just now');
    expect(ago(1)).toBe('1 min ago');
    expect(ago(60)).toBe('1 hour ago');
    expect(ago(60 * 24)).toBe('Yesterday');
    expect(ago(60 * 24 * 10)).toBe('10 Mar 2026');
    expect(formatTimeAgo('nonsense')).toBe('');
  });
});

describe('custom orders', () => {
  it('chooses cupcake questions for "Cup Cake"', () => {
    expect(getFallbackKey('Cup Cake')).toBe('cupcake');
    expect(getFallbackKey('Cupcakes')).toBe('cupcake');
    expect(getFallbackKey('Wedding Cake')).toBe('cake');
  });
  it('drops blank questions and repairs missing options', () => {
    expect(cleanFields([null, { name: ' ' }, { name: 'Size', type: 'select' }])).toEqual([{ name: 'Size', type: 'select', options: '' }]);
    expect(cleanFields(undefined)).toEqual([]);
  });
  it('reads new and old requests without printing "undefined"', () => {
    expect(summarizeRequest({ category: 'Donuts', dynamicOptions: { Quantity: '6 pcs', Filling: '' } })).toBe('Donuts • 6 pcs');
    expect(getRequestChoices({ weight: '2 lb', flavor: 'Vanilla' })).toHaveLength(2);
    expect(summarizeRequest({})).toBe('Custom Cake');
  });
  it('replaces every underscore in a status', () => expect(formatStatus('out_for_delivery')).toBe('OUT FOR DELIVERY'));
});

describe('photos', () => {
  it('makes a huge photo smaller until it fits', async () => {
    resizer.size = ({ width }) => (width > 600 ? 5_000_000 : 1000);
    const image = await prepareImage('file://huge.jpg');
    expect(image.length).toBeLessThan(MAX_IMAGE_CHARS);
    expect(resizer.calls).toHaveLength(3);
  });
  it('refuses a photo that cannot be made small enough', async () => {
    resizer.size = () => 5_000_000;
    await expect(prepareImage('file://huge.jpg')).rejects.toThrow('too large');
  });
});
