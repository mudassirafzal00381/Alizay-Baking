import { describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { callsTo, failNext, getData, listData, seed } from '../fakes/store.js';
import { isInStock, parsePrice } from '../../src/utils/format';
import { compressImage, MAX_IMAGE_CHARS } from '../../src/utils/image';
import { fakePictures, openPage, picture, type } from './helpers.jsx';

const CATEGORIES = { 'categories/c1': { name: 'Cookies', status: 'Active' }, 'categories/c2': { name: 'Birthday Cakes', status: 'Active' } };

describe('pictures', () => {
  it('makes a huge picture smaller', async () => {
    const drawn = fakePictures({ width: 8000, height: 6000 });
    expect(await compressImage(picture())).toMatch(/^data:image\/jpeg/);
    expect(drawn[0]).toEqual({ width: 800, height: 600 });
  });
  it('refuses a picture that stays too large, and other files', async () => {
    fakePictures({ length: MAX_IMAGE_CHARS + 1 });
    await expect(compressImage(picture())).rejects.toThrow('too large');
    await expect(compressImage(new File(['x'], 'a.pdf', { type: 'application/pdf' }))).rejects.toThrow('valid image');
  });
});

describe('product values', () => {
  it('reads prices', () => {
    expect(['1200', 99.6, '0', '-5', '', ' ', 'abc', null, Infinity].map(parsePrice)).toEqual([1200, 100, null, null, null, null, null, null, null]);
  });
  it('uses the same stock rule as the customer app', () => {
    expect([{}, { stock: 0 }, { stock: 3 }, { stock: '0' }, { stock: 5, isAvailable: false }, { stock: null }].map(isInStock))
      .toEqual([true, false, true, false, false, true]);
  });
});

describe('products', () => {
  const add = async (user, { name = 'Brownie', price = '300', unit = 'piece' } = {}) => {
    await user.click(screen.getByText('Add Product'));
    fireEvent.change(screen.getByLabelText('Product Name'), { target: { value: name } });
    fireEvent.change(screen.getByLabelText('Price'), { target: { value: price } });
    fireEvent.change(screen.getByLabelText('Price Unit'), { target: { value: unit } });
    fireEvent.submit(screen.getByLabelText('Price').closest('form'));
  };

  it('saves the category that is shown, with a small picture', async () => {
    const user = userEvent.setup();
    fakePictures();
    await openPage('/products', { docs: CATEGORIES });
    await user.click(screen.getByText('Add Product'));
    await user.upload(screen.getByLabelText('Product Image'), picture());
    await type(user, screen.getByLabelText('Product Name'), '  Brownie ');
    await type(user, screen.getByLabelText('Price'), '300');
    await user.selectOptions(screen.getByLabelText('Price Unit'), 'piece');
    expect(screen.getByLabelText('Category')).toHaveValue('Cookies');
    fireEvent.submit(screen.getByLabelText('Price').closest('form'));
    fireEvent.submit(screen.getByLabelText('Price').closest('form'));
    await waitFor(() => expect(listData('products')).toHaveLength(1));
    expect(listData('products')[0]).toMatchObject({ name: 'Brownie', price: 300, category: 'Cookies', stock: 99, isAvailable: true });
    expect(listData('products')[0].image).toMatch(/^data:image\/jpeg/);
  });

  it.each([['   ', '300'], ['Brownie', '0'], ['Brownie', '-5']])('refuses name "%s" with price %s', async (name, price) => {
    const user = userEvent.setup();
    await openPage('/products', { docs: CATEGORIES });
    await add(user, { name, price });
    expect(window.alert).toHaveBeenCalled();
    expect(listData('products')).toHaveLength(0);
  });

  it('does not save a price without saying what it is for', async () => {
    const user = userEvent.setup();
    await openPage('/products', { docs: CATEGORIES });
    await add(user, { unit: '' });
    expect(window.alert).toHaveBeenLastCalledWith(expect.stringContaining('what the price is for'));
    fireEvent.change(screen.getByLabelText('Price Unit'), { target: { value: 'box' } });
    fireEvent.submit(screen.getByLabelText('Price').closest('form'));
    expect(window.alert).toHaveBeenLastCalledWith(expect.stringContaining('how many are in one box'));
    expect(listData('products')).toHaveLength(0);
    fireEvent.change(screen.getByLabelText('How Many in One Box'), { target: { value: '6' } });
    fireEvent.submit(screen.getByLabelText('Price').closest('form'));
    await waitFor(() => expect(listData('products')[0]).toMatchObject({ priceUnit: 'box', unitCount: 6, hasPhoto: false }));
  });

  it('remembers the earlier name, so that old links still arrive', async () => {
    const user = userEvent.setup();
    await openPage('/products', { docs: { ...CATEGORIES, 'products/p': { name: 'Trufle', category: 'Cakes', price: 1000, priceUnit: 'lb', stock: 5, allergensChecked: true } } });
    const rename = async (from, to) => {
      await user.click(await screen.findByRole('button', { name: from }));
      await type(user, screen.getByDisplayValue(from), to);
      fireEvent.submit(screen.getByLabelText('Price').closest('form'));
      await waitFor(() => expect(getData('products/p').name).toBe(to));
    };
    await rename('Trufle', 'Truffle');
    expect(getData('products/p').earlierNames).toEqual(['Trufle']);
    await rename('Truffle', 'Truffle!'); // the same address: nothing to remember
    expect(getData('products/p').earlierNames).toEqual(['Trufle']);
  });

  it('lists what customers cannot read yet, and saves the food facts', async () => {
    const user = userEvent.setup();
    await openPage('/products', { docs: { ...CATEGORIES, 'products/p': { name: 'Truffle', category: 'Cakes', price: 1000, priceUnit: 'lb', stock: 5 } } });
    expect(await screen.findByText('1 product needs food facts')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Truffle' }));
    await type(user, screen.getByLabelText('Ingredients'), 'Flour, cocoa');
    await type(user, screen.getByLabelText('Flavours'), 'Chocolate');
    await type(user, screen.getByLabelText('Flavour choices'), 'Chocolate');
    await user.click(screen.getByLabelText('Milk'));
    await user.click(screen.getByLabelText(/I checked the whole recipe/));
    await user.selectOptions(screen.getByLabelText('Sugar-free'), 'order');
    await type(user, screen.getByLabelText('Storage'), 'In the fridge');
    fireEvent.submit(screen.getByLabelText('Price').closest('form'));
    expect(window.alert).toHaveBeenLastCalledWith(expect.stringContaining('at least two flavours'));
    await type(user, screen.getByLabelText('Flavour choices'), 'Chocolate, Vanilla, vanilla');
    fireEvent.submit(screen.getByLabelText('Price').closest('form'));
    await waitFor(() => expect(getData('products/p')).toMatchObject({ allergensChecked: true, allergens: ['Milk'], sugarFree: 'order', storage: 'In the fridge', flavourChoices: ['Chocolate', 'Vanilla'] }));
    expect(getData('products/p')).not.toHaveProperty('choiceText');
    await waitFor(() => expect(screen.queryByText(/food facts/)).toBeNull());
  });

  it('refuses a file that is not a picture', async () => {
    await openPage('/products', { docs: CATEGORIES });
    fireEvent.click(screen.getByText('Add Product'));
    fireEvent.change(screen.getByLabelText('Product Image'), { target: { files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] } });
    expect(window.alert).toHaveBeenCalledWith('Please select a valid image file.');
  });

  it('keeps the form open and explains a failed save', async () => {
    const user = userEvent.setup();
    await openPage('/products', { docs: CATEGORIES });
    failNext('add', 'products');
    await add(user);
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('Failed to add')));
    expect(screen.getByLabelText('Product Name')).toHaveValue('Brownie');
  });

  it('editing an older product does not mark it sold out or move it', async () => {
    const user = userEvent.setup();
    await openPage('/products', { docs: { ...CATEGORIES, 'products/p1': { name: 'Old Cake', price: 900, category: 'Retired Cakes', occasion: 'Eid' } } });
    expect(screen.getByText('Stock In')).toBeVisible();
    await user.click(screen.getByTitle('Edit Old Cake'));
    expect(screen.getByLabelText('Category')).toHaveValue('Retired Cakes');
    await type(user, screen.getByLabelText('Price'), '950');
    await user.selectOptions(screen.getByLabelText('Price Unit'), 'lb');
    await user.click(screen.getByText('Save Changes'));
    await waitFor(() => expect(getData('products/p1')).toMatchObject({ price: 950, stock: 99, category: 'Retired Cakes', occasion: 'Eid' }));
  });

  it('can bring back a product that was marked not available', async () => {
    const user = userEvent.setup();
    await openPage('/products', { docs: { ...CATEGORIES, 'products/p1': { name: 'Tart', price: 900, category: 'Cookies', stock: 5, isAvailable: false } } });
    expect(screen.getByText('Stock Out')).toBeVisible();
    await user.click(screen.getByTitle('Edit Tart'));
    await user.selectOptions(screen.getByLabelText('Stock Status'), 'in');
    await user.selectOptions(screen.getByLabelText('Price Unit'), 'piece');
    await user.click(screen.getByText('Save Changes'));
    await waitFor(() => expect(isInStock(getData('products/p1'))).toBe(true));
  });
});

describe('categories', () => {
  it('renaming keeps products, occasions and builder questions together', async () => {
    const user = userEvent.setup();
    await openPage('/categories', {
      docs: {
        ...CATEGORIES,
        'products/p1': { name: 'Choco', category: 'Cookies' },
        'products/p2': { name: 'Other', category: 'Birthday Cakes' },
        'quick_actions/q1': { label: 'Snacks', category: 'Cookies' },
        'builderConfig/cookies': { categoryName: 'Cookies', fields: [{ name: 'Size', type: 'text' }] },
      },
    });
    await user.click(screen.getByTitle('Edit Cookies'));
    await type(user, screen.getByLabelText('Category Name'), 'Biscuits');
    await user.click(screen.getByText('Save Changes'));
    await waitFor(() => expect(getData('builderConfig/biscuits')?.fields).toHaveLength(1));
    expect(getData('categories/c1').name).toBe('Biscuits');
    expect(getData('products/p1').category).toBe('Biscuits');
    expect(getData('products/p2').category).toBe('Birthday Cakes');
    expect(getData('quick_actions/q1').category).toBe('Biscuits');
    expect(getData('builderConfig/cookies')).toBeUndefined();
  });

  it('refuses an empty or repeated name', async () => {
    const user = userEvent.setup();
    await openPage('/categories', { docs: CATEGORIES });
    await user.click(screen.getByText('Add Category', { selector: 'button' }));
    for (const name of ['   ', ' cookies ']) {
      fireEvent.change(screen.getByLabelText('Category Name'), { target: { value: name } });
      fireEvent.submit(screen.getByLabelText('Category Name').closest('form'));
    }
    expect(window.alert).toHaveBeenCalledTimes(2);
    expect(listData('categories')).toHaveLength(2);
  });

  it('does not delete a category that got a product in the meantime', async () => {
    const user = userEvent.setup();
    await openPage('/categories', { docs: CATEGORIES });
    seed({ 'products/new': { name: 'New', category: 'cookies' } });
    await user.click(screen.getByTitle('Delete Cookies'));
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('contains 1 product')));
    expect(getData('categories/c1')).toBeDefined();
  });

  it('does not give the picture of one category to the next', async () => {
    const user = userEvent.setup();
    fakePictures();
    await openPage('/categories', { docs: CATEGORIES });
    await user.click(screen.getByTitle('Edit Cookies'));
    await user.upload(screen.getByLabelText('Category Image'), picture());
    await user.click(screen.getByText('Cancel'));
    await user.click(screen.getByTitle('Edit Birthday Cakes'));
    expect(screen.queryByAltText('Preview')).toBeNull();
    await user.click(screen.getByText('Save Changes'));
    await waitFor(() => expect(callsTo('update', 'categories/c2')).toHaveLength(1));
    expect(getData('categories/c2').image).toBe('');
  });
});

describe('occasions', () => {
  it('saves the target that is shown', async () => {
    const user = userEvent.setup();
    await openPage('/quick-actions', { docs: CATEGORIES });
    await user.click(screen.getByText('Add Occasion', { selector: 'button' }));
    await type(user, screen.getByLabelText('Occasion Name'), ' Eid ');
    expect(screen.getByLabelText('Target')).toHaveValue('Cookies');
    fireEvent.submit(screen.getByLabelText('Target').closest('form'));
    await waitFor(() => expect(listData('quick_actions')[0]).toMatchObject({ label: 'Eid', category: 'Cookies' }));
  });

  it('renaming also changes the products', async () => {
    const user = userEvent.setup();
    await openPage('/quick-actions', { docs: { ...CATEGORIES, 'quick_actions/q1': { label: 'Eid', category: 'Cookies', emoji: '🌙' }, 'products/p1': { name: 'A', occasion: 'Eid' } } });
    await user.click(screen.getByTitle('Edit Eid'));
    await type(user, screen.getByLabelText('Occasion Name'), 'Eid ul Fitr');
    fireEvent.submit(screen.getByLabelText('Target').closest('form'));
    await waitFor(() => expect(getData('products/p1').occasion).toBe('Eid ul Fitr'));
  });

  it('renaming keeps the other occasions of a product', async () => {
    const user = userEvent.setup();
    await openPage('/quick-actions', { docs: { ...CATEGORIES, 'quick_actions/q1': { label: 'Eid', category: 'Cookies', emoji: '🌙' }, 'products/p1': { name: 'A', occasions: ['Birthday', 'Eid'], occasion: 'Birthday' }, 'products/p2': { name: 'B', occasions: ['Kids'], occasion: 'Kids' } } });
    await user.click(screen.getByTitle('Edit Eid'));
    await type(user, screen.getByLabelText('Occasion Name'), 'Eid ul Fitr');
    fireEvent.submit(screen.getByLabelText('Target').closest('form'));
    await waitFor(() => expect(getData('products/p1')).toMatchObject({ occasions: ['Birthday', 'Eid ul Fitr'], occasion: 'Birthday' }));
    expect(getData('products/p2').occasions).toEqual(['Kids']);
  });

  it('a product gets several occasions and flavours', async () => {
    const user = userEvent.setup();
    await openPage('/products', { docs: { ...CATEGORIES, 'quick_actions/a': { label: 'Birthday' }, 'quick_actions/b': { label: 'Eid' }, 'quick_actions/c': { label: 'Customize', category: 'custom_builder' }, 'products/p1': { name: 'Tart', price: 900, priceUnit: 'piece', category: 'Cookies', stock: 5, occasion: 'Birthday ' } } });
    await user.click(screen.getByTitle('Edit Tart'));
    expect(screen.getByLabelText('Birthday')).toBeChecked();
    expect(screen.queryByLabelText('Customize')).toBeNull();
    await user.click(screen.getByLabelText('Eid'));
    await type(user, screen.getByLabelText('Flavours'), 'Chocolate, , nutella,chocolate');
    await user.click(screen.getByText('Save Changes'));
    await waitFor(() => expect(getData('products/p1')).toMatchObject({ occasions: ['Birthday', 'Eid'], occasion: 'Birthday', flavours: ['Chocolate', 'nutella'] }));
    expect(getData('products/p1').flavourText).toBeUndefined();
  });
});

describe('builder options', () => {
  const docs = { 'categories/a': { name: 'Cup Cake' }, 'categories/b': { name: 'Birthday Cakes' }, 'categories/s': { name: 'Tea/Coffee' } };
  const names = () => screen.queryAllByLabelText('Field Name').map(i => i.value);

  it('gives cupcakes the cupcake questions, and does not change the defaults', async () => {
    const user = userEvent.setup();
    await openPage('/builder-options', { docs });
    await user.click(screen.getByText('Cup Cake'));
    await waitFor(() => expect(names()).toContain('Sponge Flavour'));
    fireEvent.change(screen.getAllByLabelText('Field Name')[0], { target: { value: 'Changed' } });
    await user.click(screen.getByText('Birthday Cakes'));
    await waitFor(() => expect(names()).toContain('Pound/Weight'));
    await user.click(screen.getByText('Cup Cake'));
    await waitFor(() => expect(names()[0]).toBe('Quantity'));
  });

  it('checks the questions and saves under the name the app looks for', async () => {
    const user = userEvent.setup();
    await openPage('/builder-options', { docs: { ...docs, 'builderConfig/tea-coffee': { fields: [{ name: 'Milk', type: 'select', options: ['Yes', 'No'] }] } } });
    await user.click(screen.getByText('Tea/Coffee'));
    await waitFor(() => expect(names()).toEqual(['Milk']));
    expect(screen.getByLabelText('Field Options')).toHaveValue('Yes, No');
    await user.click(screen.getByText('Add Field'));
    await user.click(screen.getByText('Save Configuration'));
    expect(window.alert).toHaveBeenLastCalledWith('Every field needs a name.');
    await user.type(screen.getAllByLabelText('Field Name')[1], ' Sugar ');
    await user.click(screen.getByText('Save Configuration'));
    await waitFor(() => expect(window.alert).toHaveBeenLastCalledWith('Configuration saved successfully!'));
    expect(getData('builderConfig/tea-coffee').fields.map(f => f.name)).toEqual(['Milk', 'Sugar']);
  });

  it('cannot overwrite questions that failed to load', async () => {
    const user = userEvent.setup();
    await openPage('/builder-options', { docs });
    failNext('get', 'builderConfig');
    await user.click(screen.getByText('Cup Cake'));
    expect(await screen.findByText(/Failed to load this configuration/)).toBeVisible();
    expect(screen.queryByText('Save Configuration')).toBeNull();
  });
});

describe('sliders', () => {
  it('uploads a small picture and accepts a cancelled file dialog', async () => {
    const user = userEvent.setup();
    fakePictures();
    await openPage('/');
    fireEvent.change(screen.getByLabelText('Slider image'), { target: { files: [] } });
    expect(window.alert).not.toHaveBeenCalled();
    await user.upload(screen.getByLabelText('Slider image'), picture());
    await user.click(screen.getByText('Upload Image'));
    await waitFor(() => expect(listData('homeSliders')).toHaveLength(1));
  });
});
