'use client';
import { useSyncExternalStore } from 'react';

const never = () => () => {};
// False until the page can react. On a slow phone the form is visible before that, and what
// is typed too early would be shown but not ordered, so fields stay locked until then.
export const useReady = () => useSyncExternalStore(never, () => true, () => false);
