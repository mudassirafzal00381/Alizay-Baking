// What a customer chooses for a cake, as the server checks it: weight, flavour and picture
import { beforeEach, describe, expect, it } from 'vitest';
import ordersModule from '../../functions/orders.js';
import { flavourChoicesOf, NOT_CHOSEN, poundsOf } from '../../customer-app/src/utils/cakeChoices.js';
import { adminDb, FieldValue, HttpsError } from '../fakes/functions.js';
import { listData, resetFake, seed } from '../fakes/store.js';

const api = ordersModule.createOrderApi({ db: adminDb, FieldValue, HttpsError, clock: () => new Date('2026-06-15T07:00:00Z') });
let counter = 0;
const place = (customization, expectedTotal, extra = {}) => api.placeOrder({
  key: `choices-test-key-${counter += 1}`, userName: 'Sara', userPhone: '0300-1234567', fulfillmentType: 'pickup',
  deliveryDate: '2026-06-18', deliveryTime: '5 PM', paymentMethod: 'cod', expectedTotal, items: [{ productId: 'cake', quantity: 1, customization }], ...extra,
}, { auth: { uid: 'sara', token: {} } });
const choice = () => listData('orders').at(-1).products[0].customization;
beforeEach(() => {
  resetFake();
  seed({
    'users/sara': { name: 'Sara', phone: '03001234567' }, 'settings/global': {},
    'products/cake': { name: 'Truffle', category: 'Cakes', price: 1000, flavourChoices: ['Chocolate', 'Red Velvet'] },
    'products/plain': { name: 'Plain', category: 'Cakes', price: 1000 },
  });
});

describe('weight', () => {
  it.each([[1, 1000], [1.5, 1500], [2, 2000], [3, 3000], [5, 5000], [0.5, 500], [100, 100000]])('%s lb costs PKR %s', async (pounds, total) => {
    await place({ size: `${pounds}lb`, flavor: 'Chocolate' }, total);
    expect(listData('orders')[0]).toMatchObject({ totalAmount: total });
    expect(choice().size).toBe(`${pounds}lb`);
  });
  it.each(['0lb', '-2lb', '0.1lb', '101lb', 'abc', '1e9lb', 'NaN', 'Infinitylb'])('refuses %s', async (size) => {
    await expect(place({ size }, 1000)).rejects.toThrow('weight');
    expect(poundsOf(size)).toBeNaN();
    expect(listData('orders')).toHaveLength(0);
  });
});

describe('flavour', () => {
  it('is one of the menu, written as the bakery writes it', async () => {
    await place({ size: '1lb', flavor: 'red velvet' }, 1000);
    expect(choice().flavor).toBe('Red Velvet');
    await expect(place({ size: '1lb', flavor: 'Mango' }, 1000)).rejects.toMatchObject({ details: { reason: 'choose-flavour' } });
  });
  it.each([undefined, '', 'Standard'])('%s: an old app or cart still orders, and the bakery sees that it has to ask', async (flavor) => {
    await place({ size: '1lb', flavor }, 1000);
    expect(choice().flavor).toBe(NOT_CHOSEN);
  });
  it('stays as before for products without a choice', async () => {
    await place({}, 1000, { items: [{ productId: 'plain', quantity: 1, customization: { size: '1lb' } }] });
    expect(choice().flavor).toBe('Standard');
  });
  it('is read in the same way by the website and the server', () => {
    for (const flavourChoices of [undefined, 'x', [], ['One'], ['One', ' one '], ['A', '', null, 'B ', 'a']]) expect(ordersModule.flavourChoicesOf({ flavourChoices })).toEqual(flavourChoicesOf({ flavourChoices }));
    expect(ordersModule.NOT_CHOSEN).toBe(NOT_CHOSEN);
  });
});

describe('picture', () => {
  const as = (type, bytes) => `data:image/${type};base64,${Buffer.from(bytes).toString('base64')}`;
  const JPEG = [0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4];
  const send = (designImageUrl) => place({ size: '1lb', flavor: 'Chocolate', designImageUrl }, 1000);
  it('of an allowed type is kept', async () => {
    await send(as('jpeg', JPEG));
    expect(choice().designImageUrl).toBe(as('jpeg', JPEG));
    await send(as('webp', 'RIFF1234WEBPVP8 '));
  });
  it.each([
    ['a program called JPEG', as('jpeg', 'MZ this is a program')], ['a web page called PNG', as('png', '<script>alert(1)</script>')],
    ['a PNG called JPEG', as('jpeg', [0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10])], ['a PDF', 'data:application/pdf;base64,JVBERi0='], ['nothing', 'data:image/png;base64,AAAA'],
  ])('%s is refused', async (_name, picture) => {
    await expect(send(picture)).rejects.toThrow('JPG, PNG or WebP');
    await expect(api.requestCustomOrder({ key: `choices-test-key-${counter += 1}`, category: 'Cakes', deliveryDate: '2026-06-20', designImageUrl: picture }, { auth: { uid: 'sara', token: {} } })).rejects.toThrow('JPG, PNG or WebP');
  });
  it('that is too large is refused', async () => {
    await expect(send(`data:image/jpeg;base64,/9j/${'A'.repeat(600000)}`)).rejects.toThrow('too large');
  });
});
