// The custom cake calculator in Settings, and what the bakery sees of a request from the steps
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { prepareCakePlan } from '../../src/utils/cakePlanSettings';
import { buildCustomOrderProduct, requestInstructions } from '../../src/utils/customOrder';
import { callsTo, getData } from '../fakes/store.js';
import { openPage } from './helpers.jsx';

const docs = { 'settings/global': { storeName: 'Shop', phone: '03001234567', customPricingTiers: [{ id: 't', name: 'Cream', price: 1000 }] } };

describe('the calculator in settings', () => {
  it.each([['how many people', { servingsFrom: 6, servingsTo: 4 }], ['how many people', { servingsFrom: '' }], ['rising numbers', { tierPounds: [6, 5, 25] }], ['whole rupees', { extraTierPrice: -1 }], ['hours for an answer', { replyWithin: 1.5 }]])('refuses: %s', (words, form) => {
    expect(prepareCakePlan(form).problem).toContain(words);
  });
  it('shows nothing to customers until the owner ticks it', () => {
    expect(prepareCakePlan({}).data).toEqual({ servingsFrom: 4, servingsTo: 6, tierPounds: [6, 12, 25], extraTierPrice: 0, replyWithin: 0, showEstimate: false, eventContact: '' });
  });
  it('is typed in and saved', async () => {
    await openPage('/settings', { docs });
    const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    expect(screen.getByText(/Example for 35 guests: 7 lb, 2 tiers, PKR 7,000 to 7,000/)).toBeTruthy();
    fill('To (people)', '5'); fill('2 Tiers From (lb)', '4'); fill('Price of One More Tier (PKR)', '800'); fill('We Reply Within (hours)', '3'); fill('Contact for Weddings and Events', ' Example Person ');
    fireEvent.click(screen.getByLabelText(/show customers an estimate/));
    fireEvent.click(screen.getByText('Save Links'));
    await waitFor(() => expect(getData('settings/global')).toMatchObject({ servingsFrom: 4, servingsTo: 5, tierPounds: [4, 12, 25], extraTierPrice: 800, replyWithin: 3, showEstimate: true, eventContact: 'Example Person' }));
  });
  it('is not saved when it is wrong', async () => {
    await openPage('/settings', { docs });
    fireEvent.change(screen.getByLabelText('3 Tiers From (lb)'), { target: { value: '2' } });
    fireEvent.click(screen.getByText('Save Links'));
    expect(callsTo('set', 'settings')).toHaveLength(0);
  });
});

describe('a request from the steps', () => {
  const request = {
    orderNumber: 'AB-1007', category: 'Birthday Cakes', userId: 'guest', userName: 'Omar', userPhone: '03334445555', status: 'pending_review', quotePrice: 0, source: 'website', createdAt: new Date(),
    guests: 35, deliveryDate: '2027-03-01', deliveryTime: '5:00 PM', fulfillmentType: 'delivery', venue: 'Example Hall', deliveryAddress: 'House 1', specialInstructions: 'Pink ribbon', estimate: { low: 7000, high: 10500, deliveryFee: 300 },
    dynamicOptions: { Occasion: 'Birthday', 'Number of Servings': '35 people', 'Pound/Weight': '7 lb', Tiers: '2', Filling: 'Fresh cream', Allergies: 'No nuts', 'Message on Cake': 'Mubarak' },
  };
  it('shows every answer, and fills in the order form', async () => {
    await openPage('/custom-orders', { docs: { ...docs, 'customOrders/req1': request } });
    fireEvent.click((await screen.findAllByText('Omar'))[0]);
    if (!screen.queryByText('Cake Specifications')) fireEvent.click(screen.getAllByRole('button', { name: /View|Details/ })[0]);
    await screen.findByText('Cake Specifications');
    for (const text of ['Fresh cream', 'No nuts', /PKR 7,000 to 10,500/, 'Example Hall, House 1']) expect(screen.getByText(text)).toBeTruthy();
    fireEvent.click(screen.getByText(/Convert to Formal Order/));
    const values = [...document.querySelectorAll('input, textarea, select')].map((field) => field.value);
    expect(values).toEqual(expect.arrayContaining(['Example Hall, House 1', '2027-03-01', '5:00 PM']));
  });
  it('keeps allergies and filling for the baking team', () => {
    const text = requestInstructions(request);
    for (const words of ['Pink ribbon', 'Venue: Example Hall', 'Allergies: No nuts', 'Filling: Fresh cream', 'Tiers: 2']) expect(text).toContain(words);
    expect(text).not.toMatch(/Mubarak|7 lb/); // they have their own place in the order
    expect(requestInstructions({ specialInstructions: 'Old request' })).toBe('Old request');
    expect(JSON.stringify(buildCustomOrderProduct(request, 9000, '7 lb'))).toContain('Allergies: No nuts');
  });
});
