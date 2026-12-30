// @vitest-environment jsdom
// The cake that a visitor puts together on the first page, and its way into the custom cake form
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CakeMaker from '../../website/src/components/CakeMaker.js';
import ChooseProduct from '../../website/src/components/ChooseProduct.js';
import CustomCakeForm from '../../website/src/components/CustomCakeForm.js';

const { submit } = vi.hoisted(() => ({ submit: vi.fn(async () => ({ orderNumber: 'ALZ-1' })) }));
vi.mock('../../website/node_modules/next/link.js', () => ({ default: ({ href, children, onClick }) => <a href={href} onClick={(event) => { event.preventDefault(); onClick?.(event); }}>{children}</a> }));
vi.mock('../../website/node_modules/next/navigation.js', () => ({ useRouter: () => ({ push: () => {} }) }));
vi.mock('../../website/src/lib/client/server', () => ({ submitOnce: submit }));
vi.mock('../../website/src/lib/client/session', () => ({ useSession: () => ({ status: 'in', user: { uid: 'u1' }, profile: { name: 'Sara' } }) }));
vi.mock('../../website/src/lib/client/usePhoneCheck', () => ({ usePhoneCheck: () => ({ forget: () => {} }) }));

const questions = [{ name: 'Birthday Cakes', fields: [] }];
const openForm = () => { cleanup(); render(<CustomCakeForm questions={questions} hours={0} />); return screen.getByLabelText(/Anything else/); };
const make = () => {
  render(<CakeMaker />);
  fireEvent.change(screen.getByLabelText('Words on the cake'), { target: { value: 'Salgirah Mubarak' } });
  ['Blue', 'Two', 'Roses'].forEach((name) => fireEvent.click(screen.getByRole('button', { name })));
};
beforeEach(() => { cleanup(); sessionStorage.clear(); submit.mockClear(); window.scrollTo = () => {}; });

describe('the cake maker', () => {
  it('shows the words and the choices', () => {
    make();
    expect(screen.getByRole('img').querySelector('text').textContent).toBe('Salgirah Mubarak');
    expect(screen.getByRole('img').getAttribute('aria-label')).toMatch(/2 tiers, vanilla sponge, blue icing, roses on top/);
    expect(screen.getByRole('button', { name: 'Blue' }).getAttribute('aria-pressed')).toBe('true');
  });
  it('gives the cake to the form, without the words in the address', () => {
    make();
    const link = screen.getByRole('link', { name: 'Ask for this cake' });
    expect(link.getAttribute('href')).toBe('/custom-cake');
    fireEvent.click(link);
    expect(openForm().value).toBe('2 tiers, vanilla sponge, blue icing, roses on top. Words on the cake: Salgirah Mubarak');
  });
  it('is sent once, and what the customer types wins', async () => {
    sessionStorage.setItem('alizay_wish', '1 tier, pink icing');
    const notes = openForm();
    const send = () => { const date = screen.getByLabelText('Date'); fireEvent.change(date, { target: { value: date.min } }); fireEvent.click(screen.getByRole('button', { name: 'Ask for a price' })); };
    send();
    await screen.findByText('Thank you, we have your request');
    expect(submit.mock.calls[0][2].specialInstructions).toBe('1 tier, pink icing');
    expect(openForm().value).toBe('');
    expect(notes).toBeTruthy();
    sessionStorage.setItem('alizay_wish', '1 tier, pink icing');
    const again = openForm();
    fireEvent.change(again, { target: { value: '' } });
    expect(again.value).toBe('');
  });
});

describe('choosing a cake', () => {
  it('has buttons for the weight that change the total, and shows the message in icing', () => {
    render(<ChooseProduct product={{ id: 'p1', name: 'Truffle', priceUnit: 'lb', basePrice: 1000, discount: 0, inStock: true }} />);
    fireEvent.click(screen.getByRole('button', { name: '3 lb' }));
    expect(screen.getByLabelText('Weight in lb (pounds)').value).toBe('3');
    expect(screen.getByText('PKR 3,000')).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Message on the cake/), { target: { value: 'Eid Mubarak' } });
    expect(screen.getByText('Eid Mubarak').className).toBe('plaque');
    fireEvent.change(screen.getByLabelText('Weight in lb (pounds)'), { target: { value: '2.5' } });
    expect(screen.getByRole('button', { name: '3 lb' }).getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText('PKR 2,500')).toBeTruthy();
  });
});
