// Helpers for the custom order builder questions

// Choose which built-in question list fits a category name
export const getFallbackKey = (categoryName) => {
  const name = String(categoryName || '').toLowerCase();
  if (/cup\s*cake/.test(name)) return 'cupcake';
  if (name.includes('cookie')) return 'cookie';
  if (name.includes('donut') || name.includes('doughnut')) return 'donut';
  if (name.includes('brownie')) return 'brownie';
  return 'cake';
};

// Drop unusable questions saved by the admin and fill in missing parts
export const cleanFields = (fields) =>
  (Array.isArray(fields) ? fields : [])
    .filter((field) => field && String(field.name || '').trim() !== '')
    .map((field) => ({
      ...field,
      name: String(field.name).trim(),
      type: field.type === 'select' ? 'select' : 'text',
      options: Array.isArray(field.options) ? field.options.join(',') : String(field.options || ''),
    }));
