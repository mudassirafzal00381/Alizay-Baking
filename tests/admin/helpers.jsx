import { expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from '../../src/App';
import { seed, signInAs } from '../fakes/store.js';

// Opens the real app at an address, signed in with the given role
export const openPage = async (path, { role = 'owner', docs = {} } = {}) => {
  seed({ 'users/me': { name: 'Test Admin', email: 'me@example.test', ...(role ? { role } : {}) }, ...docs });
  signInAs('me');
  window.history.pushState(null, '', path);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(<QueryClientProvider client={client}><App /></QueryClientProvider>);
  await waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
  await waitFor(() => expect(view.container.querySelector('.animate-spin')).toBeNull());
  return view;
};

export const type = async (user, element, text) => {
  await user.clear(element);
  if (text) await user.type(element, text);
};

// A browser that can draw pictures: every picture turns into `length` characters
export const fakePictures = ({ length = 1000, width = 4000, height = 3000 } = {}) => {
  const drawn = [];
  window.Image = class {
    width = width;
    height = height;
    set src(_) { queueMicrotask(() => this.onload()); }
  };
  HTMLCanvasElement.prototype.getContext = () => ({ fillRect() {}, drawImage: (...a) => drawn.push({ width: a[3], height: a[4] }) });
  HTMLCanvasElement.prototype.toDataURL = () => `data:image/jpeg;base64,${'A'.repeat(length)}`;
  URL.createObjectURL = () => 'blob:preview';
  URL.revokeObjectURL = () => {};
  return drawn;
};
export const picture = (name = 'cake.png') => new File(['x'], name, { type: 'image/png' });
