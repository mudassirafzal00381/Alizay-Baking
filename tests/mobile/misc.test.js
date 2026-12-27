import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { act, screen } from '@testing-library/react';
import FAQScreen from '../../customer-app/src/screens/misc/FAQScreen';
import PrivacyScreen from '../../customer-app/src/screens/misc/PrivacyScreen';
import TermsScreen from '../../customer-app/src/screens/misc/TermsScreen';
import { seed } from '../fakes/store.js';
import { renderApp } from './helpers.js';

const navigation = { goBack() {}, navigate() {} };

// The privacy screen used to crash because of a stray letter in the code
describe('information screens', () => {
  it.each([['FAQ', FAQScreen], ['privacy', PrivacyScreen], ['terms', TermsScreen]])('opens the %s screen', async (_, Screen) => {
    const { container } = renderApp(<Screen navigation={navigation} route={{ params: {} }} />);
    await screen.findAllByText(/\w{4,}/);
    expect(container.textContent.length).toBeGreaterThan(200);
  });

  // The app promised an email address and a status that do not exist
  it('names only the contact that the bakery has saved', async () => {
    renderApp(<PrivacyScreen />);
    expect(document.body.textContent).not.toContain('emailing');
    act(() => seed({ 'settings/global': { email: 'shop@example.test' } }));
    expect(await screen.findByText(/emailing shop@example\.test/)).toBeInTheDocument();
  });
  it('says what nobody may write in a review', async () => {
    renderApp(<TermsScreen />);
    expect(await screen.findByText(/insults, threats, hatred.*report a review.*block the account/s)).toBeInTheDocument();
  });
  it('says the truth about delivery charges, cancelling and ordering early', async () => {
    const read = (file) => readFileSync(`customer-app/src/screens/${file}`, 'utf8');
    expect(read('cart/CartScreen.js')).not.toContain('calculated after checkout');
    expect(read('misc/FAQScreen.js')).not.toContain('"Pending"');
    expect(read('home/HomeScreen.js')).not.toContain('4–6 hours');
  });
});
