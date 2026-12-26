// `size` decides how long the resized photo is; tests replace it to act as a huge photo
export const control = { size: ({ width }) => width, calls: [] };
export const SaveFormat = { JPEG: 'jpeg', PNG: 'png' };
export const ImageManipulator = {
  manipulate: (uri) => {
    let width;
    const context = {
      resize: (options) => { width = options.width; return context; },
      renderAsync: async () => ({
        saveAsync: async ({ compress }) => {
          control.calls.push({ uri, width, compress });
          return { base64: 'A'.repeat(control.size({ width, compress })) };
        },
      }),
    };
    return context;
  },
};
