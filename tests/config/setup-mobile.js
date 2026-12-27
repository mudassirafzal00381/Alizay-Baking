import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup, configure } from '@testing-library/react';
import { resetFake } from '../fakes/store.js';
import { toasts } from '../stubs/toast.js';
import { storage } from '../stubs/async-storage.js';
import { navigation, route } from '../stubs/navigation.js';
import { control as resizer } from '../stubs/expo-image-manipulator.js';
import { control as picker } from '../stubs/expo-image-picker.js';

configure({ asyncUtilTimeout: 5000 }); // a busy small computer needs more than one second
beforeEach(() => {
  resetFake();
  storage.clear();
  toasts.length = 0;
  route.params = {};
  navigation.listeners = {};
  Object.values(navigation).forEach((fn) => fn?.mockReset?.());
  resizer.size = ({ width }) => width;
  resizer.calls.length = 0;
  picker.result = { canceled: true, assets: null };
  window.alert = vi.fn();
  window.confirm = vi.fn(() => true);
});
afterEach(cleanup);
