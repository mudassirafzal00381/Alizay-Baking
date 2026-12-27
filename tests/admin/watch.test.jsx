import { expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { openPage } from './helpers.jsx';

const state = (minutes, checks) => ({ 'watch/state': { at: new Date(Date.now() - minutes * 60000), checks } });
const GOOD = { website: { ok: true, text: 'The website opens.' } };
const card = async () => within(await screen.findByRole('region', { name: 'System check' }));

it('shows the owner what is wrong', async () => {
  await openPage('/', { docs: state(5, { ...GOOD, backup: { ok: false, text: 'No backup of the database was found.' } }) });
  const check = await card();
  expect(check.getByText(/1 to look at/)).toBeVisible();
  expect(check.getByText(/No backup of the database/)).toBeVisible();
});
it('does not call it good when the check itself stands still, or never ran', async () => {
  const view = await openPage('/', { docs: state(60, GOOD) });
  expect((await card()).getByText(/stands still/)).toBeVisible();
  expect((await card()).queryByText(/No problem found/)).toBeNull();
  view.unmount();
});
it('says when it never ran', async () => {
  await openPage('/');
  expect((await card()).getByText(/has not run yet/)).toBeVisible();
});
it('is not shown to staff', async () => {
  await openPage('/', { role: 'staff', docs: state(5, GOOD) });
  await screen.findByText('Dashboard Overview');
  await waitFor(() => expect(screen.queryByRole('region', { name: 'System check' })).toBeNull());
});
