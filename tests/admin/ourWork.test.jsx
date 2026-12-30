// "Our Work", "About the Bakery" and reviews from Google or WhatsApp
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getData, listData } from '../fakes/store.js';
import { prepareReview, prepareWork } from '../../src/utils/ourWork';
import { fakePictures, openPage, picture } from './helpers.jsx';

const set = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const lastAlert = () => window.alert.mock.calls.at(-1)?.[0];

describe('our work', () => {
  it('saves a cake with a small photo, and only shows our own', async () => {
    const user = userEvent.setup();
    fakePictures();
    window.alert = vi.fn();
    await openPage('/our-work');
    await user.click(screen.getByText('Add a Cake'));
    set('Name', '  Rose cake ');
    set('Occasion', 'Birthday');
    set('Weight (lb)', '2.5');
    set('What the Customer Paid (PKR)', '3500');
    await user.click(screen.getByLabelText('Show it on the website'));
    await user.click(screen.getByText('Save Cake'));
    expect(lastAlert()).toContain('choose a photo');
    await user.upload(screen.getByLabelText('Photo'), picture());
    await user.click(screen.getByText('Save Cake'));
    expect(lastAlert()).toContain('Only cakes that you made yourself');
    expect(listData('portfolio')).toHaveLength(0);
    await user.click(screen.getByLabelText(/We made this cake ourselves/));
    await user.click(screen.getByText('Save Cake'));
    await waitFor(() => expect(listData('portfolio')).toMatchObject([{ title: 'Rose cake', occasion: 'Birthday', pounds: 2.5, price: 3500, serves: 0, ownWork: true, shown: true, image: expect.stringMatching(/^data:image\/jpeg/) }]));
  });

  it('refuses impossible numbers', () => {
    const form = { title: 'A' };
    for (const wrong of [{ pounds: '-1' }, { pounds: 'abc' }, { price: '10.5' }, { serves: '99999' }, { title: ' ' }]) expect(prepareWork({ ...form, ...wrong }).problem).toBeTruthy();
    expect(prepareWork(form).data).toMatchObject({ pounds: 0, shown: false });
  });

  it('hides and deletes a cake', async () => {
    const user = userEvent.setup();
    window.confirm = vi.fn(() => true);
    await openPage('/our-work', { docs: { 'portfolio/a': { title: 'Old cake', image: 'data:image/png;base64,AAAA', shown: true, ownWork: true } } });
    await user.click(await screen.findByLabelText('Edit Old cake'));
    await user.click(screen.getByLabelText('Show it on the website'));
    await user.click(screen.getByText('Save Cake'));
    await waitFor(() => expect(getData('portfolio/a')).toMatchObject({ shown: false, image: 'data:image/png;base64,AAAA' }));
    await user.click(await screen.findByLabelText('Delete Old cake'));
    await waitFor(() => expect(getData('portfolio/a')).toBeUndefined());
  });

  it('saves the texts about the bakery and keeps the photo', async () => {
    const user = userEvent.setup();
    window.alert = vi.fn();
    await openPage('/our-work', { docs: { 'settings/about': { name: 'Old', image: 'data:image/png;base64,AAAA', hasPhoto: true, story: 'Once' } } });
    fireEvent.change(await screen.findByLabelText('Name of the Baker'), { target: { value: ' Test Baker ' } });
    await user.click(screen.getByText('Save Texts'));
    await waitFor(() => expect(getData('settings/about')).toMatchObject({ name: 'Test Baker', story: 'Once', hygiene: '', hasPhoto: true, image: 'data:image/png;base64,AAAA' }));
  });
});

describe('reviews from outside', () => {
  it('wait for approval, name their source and need the yes of the customer', async () => {
    const user = userEvent.setup();
    window.alert = vi.fn();
    await openPage('/reviews');
    await user.click(screen.getByText(/Add a Review/));
    set('Customer Name', 'Hina');
    set('What the Customer Wrote', 'Very good cake');
    await user.click(screen.getByText('Save Review'));
    expect(lastAlert()).toContain('where the customer wrote');
    set('Where', 'WhatsApp');
    await user.click(screen.getByText('Save Review'));
    expect(lastAlert()).toContain('ask the customer first');
    expect(listData('reviews')).toHaveLength(0);
    await user.click(screen.getByLabelText(/This is a real customer/));
    await user.click(screen.getByText('Save Review'));
    await waitFor(() => expect(listData('reviews')).toHaveLength(1));
    const [saved] = listData('reviews');
    expect(saved).toMatchObject({ userName: 'Hina', source: 'WhatsApp', addedBy: 'me', isApproved: false, status: 'Pending', hasPhoto: false });
    expect(saved).not.toHaveProperty('rating');
    expect(saved).not.toHaveProperty('userId');
    const row = (await screen.findByText('Hina')).closest('tr');
    expect(row).toHaveTextContent('From WhatsApp');
    expect(row).toHaveTextContent('No stars given');
    await user.click(within(row).getByTitle('Approve Review'));
    await waitFor(() => expect(listData('reviews')[0]).toMatchObject({ isApproved: true, status: 'Approved' }));
  });

  it('refuses a link that is not a web address', () => {
    expect(prepareReview({ userName: 'A', comment: 'B', source: 'Google', sourceLink: 'javascript:alert(1)', customerAgreed: true }, 'me').problem).toContain('https://');
  });

  it('staff can approve but not add', async () => {
    await openPage('/reviews', { role: 'staff', docs: { 'reviews/s': { userName: 'Sample', rating: 5, comment: 'x', isApproved: true } } });
    expect(await screen.findByText('Sample, never on the website')).toBeTruthy();
    expect(screen.queryByText(/Add a Review/)).toBeNull();
  });
});
