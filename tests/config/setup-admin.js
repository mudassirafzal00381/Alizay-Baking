import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { resetFake } from '../fakes/store.js';

beforeEach(() => {
  resetFake();
  window.alert = vi.fn();
  window.confirm = vi.fn(() => true);
  window.open = vi.fn();
  Element.prototype.scrollIntoView = () => {};
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(cleanup);
