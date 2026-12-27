// What a reviewer of the stores looks for in the app
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import ProductCard from '../../customer-app/src/components/ProductCard';
import ProductDetailScreen from '../../customer-app/src/screens/products/ProductDetailScreen';
import FavoritesScreen from '../../customer-app/src/screens/auth/account/FavoritesScreen';
import RecentlyViewedScreen from '../../customer-app/src/screens/auth/account/RecentlyViewedScreen';
import SignUpScreen from '../../customer-app/src/screens/auth/SignUpScreen';
import { failNext, getData, seed } from '../fakes/store.js';
import { navigation, route } from '../stubs/navigation.js';
import { storage } from '../stubs/async-storage.js';
import { toasts } from '../stubs/toast.js';
import { COOKIE, renderApp, signedIn } from './helpers';

const SAMPLE = { ...COOKIE, rating: 4.9, reviewCount: 124 }; // as the first products were saved
const review = (userId, rating, comment) => ({ userId, userName: userId, productId: 'p1', rating, comment, isApproved: true, status: 'Approved' });
const page = () => document.body.textContent;
const openProduct = async () => {
  seed({ 'products/p1': SAMPLE, 'reviews/a': review('ali', 5, 'Lovely cookies'), 'reviews/b': review('rude', 2, 'Bad words') });
  route.params = { product: { id: 'p1', ...SAMPLE } };
  renderApp(<ProductDetailScreen navigation={navigation} />);
  await screen.findByText('Lovely cookies');
};
const press = async (element) => { await act(async () => { fireEvent.click(element); }); };

describe('honest numbers', () => {
  it('shows no invented rating on a card', async () => {
    renderApp(<ProductCard product={{ id: 'p1', ...SAMPLE }} />);
    await screen.findByText(COOKIE.name);
    expect(page()).not.toMatch(/4\.9|124/);
  });
  it('counts the stars of a product from its real reviews', async () => {
    await openProduct();
    expect(page()).toContain('3.5 (2 reviews)');
    expect(page()).not.toMatch(/4\.9|124/);
  });
  it.each([['favourites', FavoritesScreen], ['recently viewed', RecentlyViewedScreen]])('%s never show sample products as real ones', async (_name, Screen) => {
    signedIn();
    seed({ 'favorites/f1': { userId: 'u1', productId: 'p1' } });
    storage.set('@recently_viewed:u1', JSON.stringify(['p1']));
    renderApp(<Screen navigation={navigation} />);
    await act(async () => { await new Promise((resolve) => { setTimeout(resolve, 50); }); });
    expect(page()).not.toContain('Chocolate Truffle Cake');
  });
});

describe('reporting a review', () => {
  it('hides everything of that person on this phone, also later, and tells the bakery', async () => {
    window.confirm = vi.fn(() => true);
    await openProduct();
    await press(screen.getAllByText('Report')[page().indexOf('Bad words') < page().indexOf('Lovely cookies') ? 0 : 1]);
    await waitFor(() => expect(page()).not.toContain('Bad words'));
    expect(page()).toContain('Lovely cookies');
    await waitFor(() => expect(getData('reviews/b')).toMatchObject({ reports: 1, isApproved: true }));
    expect(storage.get('@hidden_reviews')).toContain('rude');
  });
  it('says so when the bakery could not be told', async () => {
    window.confirm = vi.fn(() => true);
    await openProduct();
    failNext('request', 'reportReview');
    await press(screen.getAllByText('Report')[0]);
    await waitFor(() => expect(toasts.at(-1).text2).toMatch(/does not know yet/));
  });
});

it('shows the terms and the privacy policy before an account is made', async () => {
  renderApp(<SignUpScreen navigation={navigation} />);
  await press(await screen.findByText('Privacy Policy'));
  expect(navigation.navigate).toHaveBeenCalledWith('PrivacyScreen');
  await press(screen.getByText('Terms'));
  expect(navigation.navigate).toHaveBeenCalledWith('TermsScreen');
});
