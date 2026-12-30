// @vitest-environment jsdom
// The custom cake form in steps: guests, back and next, refresh, a failed picture, sending
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CustomCakeForm from '../../website/src/components/CustomCakeForm.js';
import { cakeDraft, cakePhotos } from '../../website/src/lib/client/cakeDraft.js';
import { categoryFor, kindsOf } from '../../website/src/lib/cakeForm.js';

const { submit, picture, who } = vi.hoisted(() => ({ submit: vi.fn(), picture: vi.fn(), who: { session: { status: 'out' } } }));
vi.mock('../../website/node_modules/next/link.js', () => ({ default: ({ href, children, ...rest }) => <a href={href} {...rest}>{children}</a> }));
vi.mock('../../website/src/lib/client/server', () => ({ submitOnce: submit }));
vi.mock('../../website/src/lib/client/session', () => ({ useSession: () => who.session }));
vi.mock('../../website/src/lib/client/photo', () => ({ PHOTO_TYPES: ['image/jpeg'], preparePhoto: picture }));

const RULES = { showEstimate: true, customPricingTiers: [{ name: 'Cream', price: 1000 }, { name: 'Fondant', price: 1500 }], deliveryFee: 300, freeDeliveryAbove: 0 };
const QUESTIONS = [{ name: 'Birthday Cakes', fields: [{ name: 'Flavour', type: 'select', options: 'Vanilla, Chocolate' }, { name: 'Shape', type: 'select', options: 'Round, Heart' }] }, { name: 'Cookies', fields: [{ name: 'Quantity', type: 'text', options: '' }] }];
const open = (rules = RULES, props) => render(<CustomCakeForm questions={QUESTIONS} occasions={[]} whatsapp="https://wa.me/923001234567" rules={rules} deposit="" reply="" {...props} />);
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name) => fireEvent.click(screen.getByRole('button', { name }));
const heading = () => screen.getByRole('heading', { level: 2 }).textContent;
const weight = () => screen.getByLabelText('Weight in lb').value;
const first = () => { type('Occasion', 'Birthday'); type('Date', screen.getByLabelText('Date').max); const time = screen.getByLabelText('Time'); type('Time', time.options[1].value); press('Next'); };
const upTo = (step, guests = '35') => {
  first();
  if (step > 1) { type('How many guests?', guests); press('Next'); }
  if (step > 2) { type('Finish', 'Fondant'); type('Words on the cake (optional)', 'Mubarak Sara'); press('Next'); }
  if (step > 3) { fireEvent.click(screen.getByLabelText('Home delivery')); type('Address', 'House 1'); press('Next'); }
  if (step > 4) { type('Name', 'Omar'); type('Mobile number', '0333-4445555'); press('Next'); }
};
beforeEach(() => {
  cleanup();
  cakeDraft.write(undefined); cakePhotos.write(undefined);
  submit.mockReset().mockResolvedValue({ orderNumber: 'AB-1007' }); picture.mockReset();
  who.session = { status: 'out' };
  window.scrollTo = () => {}; Element.prototype.scrollIntoView = () => {};
});

describe('guests and size', () => {
  it.each([['9', '2', '1 tier', 'PKR 2,000 to 3,000'], ['17', '3.5', '1 tier', 'PKR 3,500 to 5,250'], ['35', '7', '2 tiers', 'PKR 7,000 to 10,500'], ['200', '40', '4 tiers', 'PKR 40,000 to 60,000']])('%s guests: %s lb, %s', (guests, pounds, tiers, price) => {
    open(); upTo(1); type('How many guests?', guests);
    expect(weight()).toBe(pounds);
    expect(screen.getByRole('radio', { name: new RegExp(`^${tiers}`) }).checked).toBe(true);
    const box = document.querySelector('.estimate');
    expect(box.textContent).toContain(price);
    expect(box.textContent).toContain('Estimate - final price confirmed before baking');
    press('Next');
    expect(heading()).toMatch(/Design and flavour/);
  });
  it('changes with the tiers and warns when it does not fit', () => {
    open(); upTo(1); type('How many guests?', '9');
    fireEvent.click(screen.getByRole('radio', { name: /^3 tiers/ }));
    expect(weight()).toBe('12');
    type('Weight in lb', '1');
    expect(screen.getByText('1 lb can be too little for 9 guests.')).toBeTruthy();
    expect(screen.getByText(/3 tiers usually need 12 lb/)).toBeTruthy();
    press('Use the suggestion for my guests');
    expect(weight()).toBe('2');
  });
  it('shows no price while the owner has not confirmed the rates', () => {
    open({ ...RULES, showEstimate: false }); upTo(1); type('How many guests?', '9');
    expect(document.querySelector('.estimate').textContent).toMatch(/We send you the price/);
    expect(document.body.textContent).not.toMatch(/PKR/);
  });
  it.each(['', '0', 'many', '2.5', '9999'])('does not accept "%s"', (guests) => {
    open(); upTo(1); type('How many guests?', guests); press('Next');
    expect(screen.getByText(/enter how many guests/)).toBeTruthy();
    expect(heading()).toMatch(/Guests and size/);
  });
});

describe('the steps', () => {
  it('start without a chosen cake or occasion, and say what is missing', () => {
    open();
    expect(screen.getByLabelText('Occasion').value).toBe('');
    expect(document.body.textContent).not.toMatch(/Chocolate Cake/);
    press('Next');
    expect(screen.getByText('Please choose an occasion.')).toBeTruthy();
    expect(heading()).toMatch(/1 of 6/);
  });
  it('go back and forward without losing anything', () => {
    open(); upTo(3);
    press('Back');
    expect(screen.getByLabelText('Words on the cake (optional)').value).toBe('Mubarak Sara');
    press('Back');
    expect(screen.getByLabelText('How many guests?').value).toBe('35');
    press('Delivery or pickup'); // a step that was open before
    expect(heading()).toMatch(/4 of 6/);
    expect(screen.getByRole('button', { name: 'Review' }).disabled).toBe(true);
  });
  it('stay after a refresh', () => {
    open(); upTo(3);
    cleanup(); // the page is gone, only what the browser has saved is left
    expect(JSON.parse(sessionStorage.getItem('alizay_cake_draft'))).toMatchObject({ step: 3, guests: '35', message: 'Mubarak Sara' });
    open();
    expect(heading()).toMatch(/Delivery or pickup/);
    press('Back');
    expect(screen.getByLabelText('Finish').value).toBe('Fondant');
  });
  it('cakes are one choice, other things keep their own questions', () => {
    expect(kindsOf(QUESTIONS).map(({ name }) => name)).toEqual(['Cake', 'Cookies']);
    expect(categoryFor(QUESTIONS, { kind: 'cake', occasion: 'Birthday' })).toBe('Birthday Cakes');
    expect(categoryFor(QUESTIONS, { kind: 'cake', occasion: 'Eid' })).toBe('Custom Cake');
    open(); type('What would you like?', 'Cookies'); upTo(1);
    expect(screen.queryByLabelText('Weight in lb')).toBeNull();
    type('How many guests?', '20'); press('Next');
    expect(screen.getByLabelText('Quantity (optional)')).toBeTruthy();
  });
});

describe('a picture', () => {
  const choose = (at) => fireEvent.change(document.querySelectorAll('input[type=file]')[at], { target: { files: [new File(['x'], 'cake.jpg', { type: 'image/jpeg' })] } });
  it('that fails says so and stops nothing', async () => {
    open(); upTo(2);
    picture.mockRejectedValueOnce(new Error('This photo could not be read.'));
    choose(0);
    expect(await screen.findByText('This photo could not be read.')).toBeTruthy();
    press('Next');
    expect(heading()).toMatch(/Delivery or pickup/);
  });
  it('up to three, also when two get ready at once, and they stay after a refresh', async () => {
    open(); upTo(2);
    picture.mockResolvedValueOnce('data:image/jpeg;base64,one');
    choose(0);
    await screen.findByAltText('Your picture');
    let finish;
    picture.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    choose(1);
    picture.mockResolvedValueOnce('data:image/jpeg;base64,changed');
    choose(0);
    await vi.waitFor(() => expect(cakePhotos.read()).toEqual(['data:image/jpeg;base64,changed']));
    finish('data:image/jpeg;base64,two');
    await vi.waitFor(() => expect(cakePhotos.read()).toEqual(['data:image/jpeg;base64,changed', 'data:image/jpeg;base64,two']));
    cleanup(); open();
    expect(screen.getAllByAltText('Your picture')).toHaveLength(2);
  });
});

describe('sending', () => {
  it('shows a review, then the reference number and WhatsApp, without private details in the message', async () => {
    open(); upTo(5);
    const review = within(document.querySelector('.review'));
    for (const text of ['Birthday', '35', '7 lb', 'Fondant', 'Mubarak Sara', 'House 1', 'Omar']) expect(review.getByText(text)).toBeTruthy();
    expect(document.querySelector('.estimate').textContent).toMatch(/PKR 10,800.*With PKR 300 for delivery/);
    press('Ask for a price');
    expect(screen.getByText(/Sending your request/)).toBeTruthy();
    await screen.findByText('Thank you, we have your request');
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit.mock.calls[0][2]).toMatchObject({ category: 'Birthday Cakes', occasion: 'Birthday', guests: 35, pounds: 7, tiers: 2, finish: 'Fondant', fulfillmentType: 'delivery', deliveryAddress: 'House 1', userName: 'Omar', userPhone: '03334445555', confirmBy: 'whatsapp', dynamicOptions: { 'Message on Cake': 'Mubarak Sara' } });
    expect(submit.mock.calls[0][2].estimate).toBeUndefined();
    expect(screen.getByText('AB-1007')).toBeTruthy();
    const message = decodeURIComponent(screen.getByRole('link', { name: 'Send it on WhatsApp' }).href);
    for (const text of ['AB-1007', 'Guests: 35', 'Weight: 7 lb', 'Estimate: PKR 10,800']) expect(message).toContain(text);
    expect(message).not.toMatch(/House 1|Omar|0333/);
    expect(sessionStorage.getItem('alizay_cake_draft')).not.toMatch(/House 1|0333/);
    cleanup(); open(); // a refresh still shows the number
    expect(screen.getByText('AB-1007')).toBeTruthy();
    press('New request');
    expect(heading()).toMatch(/1 of 6/);
  });
  it('writes a time slot and a free delivery in words', async () => {
    open({ ...RULES, deliverySlots: [{ from: '10:00', to: '13:00', limit: 0 }], deliveryZones: [{ name: 'Area One', fee: 150, freeAbove: 3000 }] });
    upTo(3); fireEvent.click(screen.getByLabelText('Home delivery')); type('Area', 'Area One'); type('Address', 'House 1'); press('Next');
    type('Name', 'Omar'); type('Mobile number', '0333-4445555'); press('Next');
    expect(document.querySelector('.estimate').textContent).toContain('Delivery is free.');
    expect(document.querySelector('.review').textContent).toContain('10:00 AM - 1:00 PM');
    press('Ask for a price');
    await screen.findByText('Thank you, we have your request');
    expect(submit.mock.calls[0][2]).toMatchObject({ deliveryTime: '10:00 AM - 1:00 PM', deliveryArea: 'Area One' });
  });
  it('that fails keeps everything and can be tried again', async () => {
    submit.mockRejectedValueOnce(new Error('Please check your internet.'));
    open(); upTo(5); press('Ask for a price');
    expect(await screen.findByText(/Please check your internet/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ask on WhatsApp' })).toBeTruthy();
    press('Try again');
    await screen.findByText('Thank you, we have your request');
  });
  it('goes back to a step that is no longer right', () => {
    open(); upTo(5);
    cakeDraft.write({ ...cakeDraft.read(), date: '2020-01-01' });
    cleanup(); open(); press('Ask for a price');
    expect(heading()).toMatch(/Occasion and date/);
    expect(screen.getByText(/Please choose a day from/)).toBeTruthy();
    expect(submit).not.toHaveBeenCalled();
  });
  it('a customer with an account is not asked for name and number', () => {
    who.session = { status: 'in', user: { uid: 'u1' }, profile: { name: 'Sara', phone: '03001234567' } };
    open(); upTo(4);
    expect(screen.queryByLabelText('Name')).toBeNull();
    expect(screen.getByText('Sara')).toBeTruthy();
  });
});
