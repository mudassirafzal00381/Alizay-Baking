// @vitest-environment jsdom
// Phase 5: what a customer reads and chooses on a product page, and changes in the cart
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { amountWords, lettersIn, servingsFor } from '../../customer-app/src/utils/cakeChoices.js';
import { missingFacts, PLEASE_ASK } from '../../customer-app/src/utils/shopWords.js';
import CartView from '../../website/src/components/CartView.js';
import ChooseProduct from '../../website/src/components/ChooseProduct.js';
import { extrasFor } from '../../website/src/components/Extras.js';
import GoodToKnow from '../../website/src/components/GoodToKnow.js';
import PhotoField from '../../website/src/components/PhotoField.js';
import Reviews from '../../website/src/components/Reviews.js';
import { addToCart, clearCart, priceCart, readCart, updateLine } from '../../website/src/lib/client/cart.js';
import { relatedTo, toMenu, toProduct, toReviews, toRules } from '../../website/src/lib/shop.js';

vi.mock('../../website/node_modules/next/link.js', () => ({ default: ({ prefetch: _, ...rest }) => <a {...rest} /> }));
vi.mock('../../website/node_modules/next/image.js', () => ({ default: ({ src, alt }) => <img src={src} alt={alt} /> }));
vi.mock('../../website/node_modules/next/navigation.js', () => ({ useRouter: () => ({ push: () => {} }) }));
vi.mock('../../website/src/lib/client/server', () => ({ askServer: async () => ({}) }));

const SETTINGS = { openTime: '09:00', closeTime: '21:00' };
const product = (extra = {}) => toProduct({ id: 'cake', name: 'Truffle', category: 'Cakes', price: 1000, priceUnit: 'lb', stock: 9, ...extra }, SETTINGS);
const cookies = product({ id: 'cookie', name: 'Cookie', category: 'Cookies', price: 200, priceUnit: 'piece' });
const cupcakes = product({ id: 'cup', name: 'Vanilla Cupcakes', category: 'Cupcakes', price: 900, priceUnit: 'box', unitCount: 6 });
const choose = (item) => render(<ChooseProduct product={item} rules={toRules(SETTINGS)} />).container;
const write = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name) => fireEvent.click(screen.getByRole('button', { name }));
const total = () => document.querySelector('.sum').textContent;
beforeEach(() => {
  cleanup(); clearCart(); localStorage.clear();
  process.env.SHOP_DATABASE = 'local';
  vi.stubGlobal('fetch', async () => new Response('{}'));
});

describe('weight and quantity', () => {
  it.each([[1, '4 to 6', '1,000'], [1.5, '6 to 9', '1,500'], [2, '8 to 12', '2,000'], [3, '12 to 18', '3,000'], [5, '20 to 30', '5,000']])('%s lb is for %s people and costs PKR %s', (pounds, people, price) => {
    choose(product());
    const radio = screen.getByRole('radio', { name: new RegExp(`^${pounds} lb`) });
    expect(radio.closest('label')).toHaveTextContent(`${pounds} lb${people} peoplePKR ${price}`);
    fireEvent.click(radio);
    expect(total()).toBe(`1 cake of ${pounds} lbTotal PKR ${price}`);
    press('Add to cart');
    expect(readCart()[0].customization.size).toBe(`${pounds}lb`);
  });
  it('says 2 cakes x 3 lb each, and has a way to a larger cake', () => {
    choose(product({ discount: 10 }));
    expect(screen.queryByRole('spinbutton')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /^3 lb/ }));
    press('One more');
    expect(total()).toBe('2 cakes x 3 lb eachTotal PKR 5,400');
    expect(screen.getByRole('link', { name: /Need a larger cake/ })).toHaveAttribute('href', '/custom-cake');
  });
  it('has no weight, message or picture for cookies', () => {
    const page = choose(cookies);
    expect(page).not.toHaveTextContent(/lb|weight|message|picture/i);
    press('Add to cart');
    expect(readCart()[0].customization).toEqual({});
  });
  it('counts in the unit of the product', () => {
    expect([amountWords(cupcakes, 2), amountWords(cupcakes, 1), amountWords(cookies, 3), amountWords({ category: 'Donuts', priceUnit: 'dozen' }, 2), amountWords({ category: 'Cakes', priceUnit: 'piece' }, 1)])
      .toEqual(['2 boxes, 6 pieces in each', '1 box, 6 pieces in each', '3 pieces', '2 dozen (24 pieces)', '1 cake']);
    expect(servingsFor(2.5)).toBe('10 to 15 people');
  });
});

describe('flavour and message', () => {
  it('asks for a flavour only when there is a choice', () => {
    choose(product({ flavourChoices: ['Chocolate', 'Vanilla'] }));
    press('Add to cart');
    expect(screen.getByText('Please choose a flavour.')).toBeTruthy();
    expect(readCart()).toEqual([]);
    fireEvent.click(screen.getByRole('radio', { name: 'Vanilla' }));
    press('Add to cart');
    expect(readCart()[0].customization.flavor).toBe('Vanilla');
    cleanup();
    choose(product({ flavourChoices: ['Chocolate'] }));
    expect(screen.queryByText('Flavour')).toBeNull();
  });
  it('counts the letters, shows them in icing and stops a message that is too long', () => {
    const page = choose(product());
    write(/Message on the cake/, 'Eid Mubarak');
    expect(page).toHaveTextContent('11 of 50 letters');
    expect(page.querySelector('.plaque')).toHaveTextContent('Eid Mubarak');
    write(/Message on the cake/, 'a'.repeat(53));
    expect(page).toHaveTextContent('53 of 50 letters, 3 too many');
    expect(page.querySelector('.plaque')).toBeNull();
    press('Add to cart');
    expect(readCart()).toEqual([]);
    write(/Message on the cake/, 'a'.repeat(50));
    press('Add to cart');
    expect(readCart()).toHaveLength(1);
    expect(lettersIn('سالگرہ')).toBe(6);
  });
});

describe('picture', () => {
  const file = (bytes, type, size) => { const one = new File([new Uint8Array(bytes)], 'x.jpg', { type }); if (size) Object.defineProperty(one, 'size', { value: size }); return one; };
  const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0];
  const open = () => { const onChange = vi.fn(); render(<PhotoField label="Picture" value={null} onChange={onChange} />); return { onChange, pick: (one) => fireEvent.change(document.querySelector('input[type=file]'), { target: { files: [one] } }) }; };
  it.each([
    ['a PDF', file([0x25, 0x50, 0x44, 0x46], 'application/pdf'), 'JPG, PNG or WebP'],
    ['a GIF', file([0x47, 0x49, 0x46, 0x38], 'image/gif'), 'JPG, PNG or WebP'],
    ['a program with the name of a picture', file([0x4d, 0x5a, 0x90, 0, 1, 1, 1, 1, 1, 1, 1, 1], 'image/jpeg'), 'JPG, PNG or WebP'],
    ['more than 10 MB', file(JPEG, 'image/jpeg', 11 * 1024 * 1024), 'larger than 10 MB'],
  ])('refuses %s', async (_name, one, words) => {
    const { onChange, pick } = open();
    pick(one);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(words));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
  it('shows progress, and gives a small JPEG', async () => {
    URL.createObjectURL = () => 'blob:x'; URL.revokeObjectURL = () => {};
    let loaded;
    vi.stubGlobal('Image', class { naturalWidth = 2000; naturalHeight = 1000; set src(_) { loaded = () => this.onload(); } });
    HTMLCanvasElement.prototype.getContext = () => ({ fillRect() {}, drawImage() {} });
    HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,/9j/AAAA';
    const { onChange, pick } = open();
    pick(file(JPEG, 'image/jpeg'));
    await waitFor(() => expect(loaded).toBeTruthy());
    expect(screen.getByRole('progressbar')).toHaveAttribute('value', '25');
    loaded();
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('data:image/jpeg;base64,/9j/AAAA'));
  });
  it('can be removed', () => {
    const onChange = vi.fn();
    render(<PhotoField label="Picture" value="data:image/jpeg;base64,/9j/" onChange={onChange} />);
    expect(screen.getByAltText('Your picture')).toBeTruthy();
    press('Remove picture');
    expect(onChange).toHaveBeenCalledWith(null);
  });
});

describe('good to know', () => {
  const text = (extra) => { cleanup(); return render(<GoodToKnow product={product(extra)} settings={SETTINGS} />).container.textContent; };
  it('never guesses: what is not entered has to be asked', () => {
    const page = text();
    expect(page).toMatch(/Ingredients.{0,2}Please ask us before ordering/);
    expect(page).toMatch(/Sugar-free.{0,2}Please ask us before ordering/);
    expect(page).toMatch(/Please ask us before orderingMilk, Egg, Wheat \(gluten\), Nuts, Peanuts, Soy, Sesame/);
    expect(page).not.toContain('Not in the recipe');
    expect(page).not.toMatch(/Contains[A-Z]/);
  });
  it('keeps asking about what was not ticked until the whole recipe was checked', () => {
    expect(text({ allergens: ['Milk', 'Egg'] })).toMatch(/ContainsMilk, EggPlease ask us before orderingWheat \(gluten\), Nuts/);
    const checked = text({ allergens: ['Milk', 'Egg'], allergensChecked: true });
    expect(checked).toMatch(/ContainsMilk, EggNot in the recipeWheat \(gluten\), Nuts, Peanuts, Soy, Sesame/);
    expect(checked).toContain('Everything is made in one kitchen');
  });
  it('has size, servings, storage, preparation and delivery', () => {
    expect(text()).toMatch(/4 to 6 people.*fridge.*(1 day|24 hours).*PKR 300/s);
    expect(text({ storage: 'Closed box' })).toContain('Closed box');
    expect(text({ category: 'Cookies', priceUnit: 'piece' })).not.toMatch(/cream cake|1 lb/);
  });
  it('tells the owner what is missing', () => {
    expect(missingFacts({ category: 'Cookies' })).toEqual(['allergens', 'ingredients', 'sugar-free', 'storage', 'flavour']);
    expect(missingFacts({ category: 'Cakes', allergensChecked: true, ingredients: 'Flour', sugarFree: 'no', flavours: ['Vanilla'] })).toEqual([]);
    expect(PLEASE_ASK).toBe('Please ask us before ordering');
  });
});

describe('related products and reviews', () => {
  it('has only cakes with a cake, nearest first, nothing sold out', () => {
    const list = [
      product({ id: 'a', category: 'Wedding Cakes', occasions: ['Birthday'] }), product({ id: 'b', occasions: ['Birthday'] }),
      product({ id: 'c', stock: 0 }), cupcakes, cookies, product({ id: 'd', category: 'Wedding Cakes' }),
    ];
    expect(relatedTo(product({ occasions: ['Birthday'] }), list).map((item) => item.id)).toEqual(['b', 'a']);
  });
  it('shows only real reviews, with the first name', () => {
    const real = { id: '1', productId: 'cake', userId: 'u', userName: 'Sara Khan', rating: 4, comment: 'Soft and fresh.', createdAt: '2026-12-01T10:00:00Z' };
    const rows = [real, { ...real, id: '2', userId: '' }, { ...real, id: '3', productId: 'other' }, { ...real, id: '4', comment: ' ' }, { ...real, id: '5', rating: 9 }];
    expect(toReviews(rows, 'cake')).toEqual([{ id: '1', name: 'Sara', rating: 4, comment: 'Soft and fresh.', day: '2026-12-01' }]);
    const page = render(<Reviews reviews={toReviews(rows, 'cake')} rating={{ count: 1, average: 4 }} />).container;
    expect(page).toHaveTextContent('4 out of 5, from 1 review');
    expect(page).toHaveTextContent('Sara, 4 out of 51 December 2026');
    expect(page).not.toHaveTextContent('Khan');
    expect(render(<Reviews reviews={[]} rating={{ count: 0, average: 0 }} />).container).toBeEmptyDOMElement();
  });
});

describe('the cart', () => {
  const menu = toMenu([product({ flavourChoices: ['Chocolate', 'Vanilla'] }), cookies, cupcakes]);
  const open = (settings = SETTINGS) => render(<CartView menu={menu} rules={toRules(settings)} />).container;
  const cake = (customization = {}, quantity = 1) => ({ productId: 'cake', name: 'Truffle', quantity, customization: { size: '2lb', flavor: 'Chocolate', message: 'Hi', specialInstructions: '', ...customization } });
  it('changes weight, flavour, message and picture without removing the item', () => {
    addToCart(cake({ designImageUrl: 'data:image/jpeg;base64,/9j/' }));
    const [{ lineId }] = readCart();
    const page = open();
    press('Edit Truffle');
    const form = within(page.querySelector('.edit'));
    expect(form.getByRole('radio', { name: /^2 lb/ })).toBeChecked();
    fireEvent.click(form.getByRole('radio', { name: /^5 lb/ }));
    fireEvent.click(form.getByRole('radio', { name: 'Vanilla' }));
    fireEvent.change(form.getByLabelText(/Message on the cake/), { target: { value: 'Eid Mubarak' } });
    press('Remove picture');
    press('Save changes');
    expect(readCart()).toEqual([{ lineId, productId: 'cake', name: 'Truffle', quantity: 1, customization: { size: '5lb', flavor: 'Vanilla', message: 'Eid Mubarak', specialInstructions: '' } }]);
    expect(page.querySelector('.edit')).toBeNull();
    expect(page).toHaveTextContent('PKR 5,000');
  });
  it('leaves everything as it was after Cancel', () => {
    addToCart(cake());
    const before = JSON.stringify(readCart());
    open();
    press('Edit Truffle');
    fireEvent.click(screen.getByRole('radio', { name: /^5 lb/ }));
    press('Cancel');
    expect(JSON.stringify(readCart())).toBe(before);
  });
  it('joins two lines that have become the same', () => {
    addToCart(cake({}, 2)); addToCart(cake({ size: '3lb' }));
    updateLine(readCart()[1].lineId, cake());
    expect(readCart().map((line) => line.quantity)).toEqual([3]);
  });
  it('adds the fee only after delivery is chosen, and remembers the choice', () => {
    addToCart(cake());
    const page = open();
    const bill = () => page.querySelector('.bill').textContent;
    expect(bill()).toContain('Not chosen yet');
    expect(bill()).not.toContain('300');
    fireEvent.click(screen.getByLabelText('Home delivery'));
    expect(bill()).toMatch(/PKR 300.*PKR 2,300/);
    fireEvent.click(screen.getByLabelText('I collect it'));
    expect(bill()).not.toMatch(/300/);
    cleanup();
    open();
    expect(screen.getByLabelText('I collect it')).toBeChecked();
  });
  it('says how much is missing for free delivery, only when the bakery offers that', () => {
    addToCart(cake());
    expect(open()).not.toHaveTextContent('free delivery');
    cleanup();
    expect(open({ ...SETTINGS, deliveryFee: 300, deliveryFreeAbove: 5000 })).toHaveTextContent('Add PKR 3,000 for free delivery');
    fireEvent.click(screen.getByLabelText('I collect it'));
    expect(screen.queryByText(/for free delivery/)).toBeNull();
  });
  it('says how long the order takes', () => {
    addToCart(cake());
    expect(open()).toHaveTextContent(/This order needs .* to prepare/);
  });
  it('offers extras only when they are sold and not in the cart', () => {
    expect(extrasFor(menu, [])).toMatchObject([{ id: 'cup' }]);
    expect(extrasFor(menu, [{ productId: 'cup' }])).toEqual([]);
    expect(extrasFor({ ...menu, cup: { ...menu.cup, inStock: false } }, [])).toEqual([]);
    addToCart(cake());
    open();
    press('Add Vanilla Cupcakes');
    expect(readCart().map((line) => line.productId)).toEqual(['cake', 'cup']);
  });
});

describe('carts from before this change', () => {
  const save = (list) => localStorage.setItem('alizay_cart', JSON.stringify(list));
  const menu = toMenu([product(), cookies]);
  it('keep their weight, long message and missing fields', () => {
    const message = 'x'.repeat(90);
    save([{ productId: 'cake', name: 'Truffle', quantity: 1, customization: { size: '2.5lb', message } }, { lineId: 'b', productId: 'cookie', name: 'Cookie', quantity: 2 }]);
    expect(priceCart(readCart(), menu)).toMatchObject({ subtotal: 2900, unclear: [], soldOut: [] });
    const page = render(<CartView menu={menu} rules={toRules(SETTINGS)} />).container;
    expect(page).toHaveTextContent('2.5 lb');
    expect(screen.getByRole('link', { name: 'Go to checkout' })).toBeTruthy();
    press('Edit Truffle');
    expect(screen.getByRole('radio', { name: /^2.5 lb/ })).toBeChecked();
    expect(screen.getByLabelText(/Message on the cake/)).toHaveValue(message);
  });
  it('without a number for each line can still be changed line by line', () => {
    save([{ productId: 'cookie', name: 'Cookie', quantity: 1 }, { productId: 'cake', name: 'Truffle', quantity: 1, customization: { size: '1lb' } }]);
    render(<CartView menu={menu} rules={toRules(SETTINGS)} />);
    press('Remove Cookie');
    expect(readCart().map((line) => line.productId)).toEqual(['cake']);
  });
  it('ask again for a weight or flavour that cannot be ordered', () => {
    const flavours = toMenu([product({ flavourChoices: ['Chocolate', 'Vanilla'] })]);
    save([{ lineId: 'a', productId: 'cake', quantity: 1, customization: { size: '0lb' } }]);
    render(<CartView menu={flavours} rules={toRules(SETTINGS)} />);
    expect(screen.getByText('Please choose the weight again.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Go to checkout' })).toBeNull();
    press('Edit Truffle'); press('Save changes');
    expect(screen.getByText('Please choose a weight.')).toBeTruthy();
    expect(priceCart([{ productId: 'cake', quantity: 1, customization: { size: '1lb', flavor: 'Mango' } }], flavours).unclear).toHaveLength(1);
    expect(priceCart([{ productId: 'cake', quantity: 1, customization: { size: '1lb', flavor: 'Standard' } }], flavours).unclear).toEqual([]);
  });
});
