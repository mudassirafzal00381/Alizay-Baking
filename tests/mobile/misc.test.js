import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import FAQScreen from '../../customer-app/src/screens/misc/FAQScreen';
import PrivacyScreen from '../../customer-app/src/screens/misc/PrivacyScreen';
import TermsScreen from '../../customer-app/src/screens/misc/TermsScreen';
import { renderApp } from './helpers.js';

const navigation = { goBack() {}, navigate() {} };

// The privacy screen used to crash because of a stray letter in the code
describe('information screens', () => {
  it.each([['FAQ', FAQScreen], ['privacy', PrivacyScreen], ['terms', TermsScreen]])('opens the %s screen', async (_, Screen) => {
    const { container } = renderApp(<Screen navigation={navigation} route={{ params: {} }} />);
    await screen.findAllByText(/\w{4,}/);
    expect(container.textContent.length).toBeGreaterThan(200);
  });
});
