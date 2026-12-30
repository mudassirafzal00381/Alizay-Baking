// @vitest-environment jsdom
// After logging in, the customer goes on with the order, also while the database is slow
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import AccountView from '../../website/src/components/AccountView.js';

const { push, account, who } = vi.hoisted(() => ({ push: vi.fn(), account: { signUp: vi.fn(), logIn: vi.fn() }, who: { session: { status: 'out' } } }));
const router = { push };
vi.mock('../../website/node_modules/next/link.js', () => ({ default: ({ href, children }) => <a href={href}>{children}</a> }));
vi.mock('../../website/node_modules/next/navigation.js', () => ({ useRouter: () => router }));
vi.mock('../../website/src/lib/client/session', () => ({ useSession: () => who.session }));
vi.mock('../../website/src/lib/client/account', () => ({ ...account, isValidEmail: () => true, watchAddresses: () => () => {}, logOut: () => {} }));

const IN = { status: 'in', user: { uid: 'u1', email: 'a@example.test' }, profile: { name: 'Sara', phone: '03001234567' } };
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const join = () => {
  fireEvent.click(screen.getByRole('button', { name: 'New account' }));
  type('Name', 'Sara'); type('Mobile number', '03001234567'); type('Email', 'a@example.test'); type(/Password/, 'pass1234');
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
};
beforeEach(() => { cleanup(); push.mockReset(); who.session = { status: 'out' }; });

it('goes on when the account is there, although the database has not answered yet', () => {
  account.signUp.mockReturnValue(new Promise(() => {})); // never answers
  const { rerender } = render(<AccountView next="/custom-cake" />);
  join();
  who.session = IN;
  rerender(<AccountView next="/custom-cake" />);
  expect(push.mock.calls).toEqual([['/custom-cake']]);
});
it('goes on only once when both are ready', async () => {
  let answer;
  account.signUp.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
  const { rerender } = render(<AccountView next="/checkout" />);
  join();
  who.session = IN;
  rerender(<AccountView next="/checkout" />);
  answer();
  await new Promise((resolve) => { setTimeout(resolve, 20); });
  expect(push).toHaveBeenCalledTimes(1);
});
it('sends nobody away who only opens the account page', () => {
  who.session = IN;
  render(<AccountView next="/checkout" />);
  expect(screen.getByText('Hello Sara')).toBeTruthy();
  expect(push).not.toHaveBeenCalled();
});
