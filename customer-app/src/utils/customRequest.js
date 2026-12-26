// Read the customer's choices from a custom order request.
// The builder saves them in `dynamicOptions`; older requests used top-level fields.

const LEGACY_FIELDS = ['weight', 'flavor', 'shape', 'layers', 'frosting', 'decoration'];

export const getRequestChoices = (request) => {
  const options = request?.dynamicOptions && typeof request.dynamicOptions === 'object' ? request.dynamicOptions : {};
  const chosen = Object.entries(options)
    .filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== '')
    .map(([name, value]) => ({ name, value: String(value) }));
  if (chosen.length > 0) return chosen;
  return LEGACY_FIELDS
    .filter((key) => request?.[key])
    .map((key) => ({ name: key.charAt(0).toUpperCase() + key.slice(1), value: String(request[key]) }));
};

export const summarizeRequest = (request, limit = 3) => {
  const choices = getRequestChoices(request).slice(0, limit).map((c) => c.value);
  return [request?.category || 'Custom Cake', ...choices].join(' • ');
};
