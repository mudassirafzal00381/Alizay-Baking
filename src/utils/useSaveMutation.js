import { useRef } from 'react';
import { useMutation } from '@tanstack/react-query';

// useMutation for saving: a second click while the first one is still being saved does
// nothing. `isPending` alone is too late for that; it only changes with the next render.
export const useSaveMutation = (options) => {
  const running = useRef(false);
  const mutation = useMutation({
    ...options,
    mutationFn: async (variables) => {
      try {
        return await options.mutationFn(variables);
      } finally {
        running.current = false;
      }
    },
  });

  const start = () => {
    if (running.current) return false;
    running.current = true;
    return true;
  };

  return {
    ...mutation,
    mutate: (variables) => { if (start()) mutation.mutate(variables); },
    // resolves to `undefined` when the click was ignored
    mutateAsync: async (variables) => (start() ? mutation.mutateAsync(variables) : undefined),
  };
};
