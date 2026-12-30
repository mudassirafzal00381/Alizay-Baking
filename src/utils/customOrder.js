// Shared helpers for custom order requests (used by Custom Orders and Messages pages)

// The mobile app saves the customer's choices in `dynamicOptions`, keyed by the
// question name. Older requests stored them as top-level fields, so check both.
// Questions were spelled "Flavor" and "Colors" until December 2026.
export const getRequestDisplayData = (req) => {
  const dynamicOptions = req?.dynamicOptions && typeof req.dynamicOptions === 'object' ? req.dynamicOptions : {};

  const getValue = (keys, legacyValue, fallback) => {
    for (const value of [...keys.map(key => dynamicOptions[key]), legacyValue]) {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        return value;
      }
    }
    return fallback;
  };

  return {
    tiers: getValue(['Tiers'], req?.tiers, 'Not selected'),
    flavor: getValue(['Flavour', 'Flavor', 'flavor', ...['Sponge', 'Cookie', 'Donut', 'Brownie'].flatMap((kind) => [`${kind} Flavour`, `${kind} Flavor`])], req?.flavor, 'Not selected'),
    weight: getValue(['Pound/Weight', 'Weight', 'weight', 'Pound Weight', 'Quantity'], req?.weight, 'Not selected'),
    shape: getValue(['Shape', 'shape'], req?.shape, 'Not selected'),
    layers: getValue(['Number of Layers', 'Layers', 'layers'], req?.layers, 'Not selected'),
    frosting: getValue(['Cream/Frosting', 'Frosting', 'frosting'], req?.frosting, 'Not selected'),
    decoration: getValue(['Decoration', 'Theme', 'Colours', 'Colors', 'decoration'], req?.decoration, 'Not selected'),
    theme: getValue(['Theme', 'theme'], req?.theme, 'Not selected'),
    message: getValue(['Message on Cake', 'message'], req?.message, ''),
    servings: getValue(['Number of Servings', 'Servings', 'servings'], req?.servings, 'Not selected'),
    font: getValue(['Font style', 'Font', 'font'], req?.font, 'Script')
  };
};

// The answers that have no place of their own in an order (filling, allergies, budget...) go into
// the instructions, so that nothing the customer wrote is lost for the baking team
const IN_ORDER = /^(sponge |cookie |donut |brownie )?flavou?rs?$|^(pound\/weight|weight|pound weight|quantity|shape|number of layers|layers|cream\/frosting|frosting|theme|message on cake|please answer by)$/i;
export const requestInstructions = (req) => [req?.specialInstructions, req?.venue ? `Venue: ${req.venue}` : '', ...Object.entries(req?.dynamicOptions || {})
  .filter(([name, value]) => !IN_ORDER.test(name) && String(value ?? '').trim()).map(([name, value]) => `${name}: ${value}`)].filter(Boolean).join('\n');

// Weight/quantity to pre-fill in the convert form: what the customer asked for
export const getInitialWeight = (req) => {
  const { weight } = getRequestDisplayData(req);
  return weight === 'Not selected' ? '2 lb' : weight;
};

// Build the product line for the final order.
// Every field needs a value: Firestore rejects documents containing `undefined`.
export const buildCustomOrderProduct = (req, finalPrice, finalWeight) => {
  const data = getRequestDisplayData(req);
  const price = Number(finalPrice);
  const specs = [data.flavor, data.shape].filter(value => value !== 'Not selected').join(' / ');
  const name = `Custom ${req.category || 'Cake'}`;

  return {
    productId: 'custom_cake',
    productName: specs ? `${name} (${specs})` : name,
    quantity: 1,
    productPrice: price,
    originalPrice: price,
    sizeMultiplier: 1, // final price is for the whole item, not per pound
    discount: 0,
    customization: {
      size: finalWeight || '',
      weight: finalWeight || '',
      shape: data.shape,
      layers: data.layers,
      flavor: data.flavor,
      frosting: data.frosting,
      theme: data.theme,
      decoration: data.decoration,
      message: data.message,
      font: data.font,
      specialInstructions: requestInstructions(req),
      designImageUrl: req.designImageUrl || '',
      inspirationVideoUrl: req.inspirationVideoUrl || ''
    }
  };
};
