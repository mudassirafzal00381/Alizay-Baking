import { useEffect } from 'react';
import { vi } from 'vitest';
export const navigation = {
  navigate: vi.fn(), goBack: vi.fn(), replace: vi.fn(), reset: vi.fn(), push: vi.fn(), popTo: vi.fn(),
  canGoBack: () => true, listeners: {},
  addListener(name, fn) { this.listeners[name] = fn; return () => { delete this.listeners[name]; }; },
};
export const route = { params: {} };
export const navigationRef = { ...navigation, isReady: () => true, resetRoot: vi.fn() };
export const createNavigationContainerRef = () => navigationRef;
export const useNavigation = () => navigation;
export const useRoute = () => route;
export const useFocusEffect = (effect) => useEffect(effect, [effect]);
