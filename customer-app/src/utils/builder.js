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

// The questions when the admin has not set any for a category. Used by the app and the website.
export const FALLBACK_CONFIG = {
  cake: [
    { name: 'Flavour', type: 'select', options: 'Chocolate, Vanilla, Red Velvet, Marble, Strawberry' },
    { name: 'Sponge Type', type: 'select', options: 'Standard, Premium' },
    { name: 'Number of Layers', type: 'select', options: '1 Layer, 2 Layers, 3 Layers, 4+ Layers' },
    { name: 'Shape', type: 'select', options: 'Round, Square, Heart, Custom' },
    { name: 'Pound/Weight', type: 'select', options: '1 lb, 2 lb, 3 lb, 4 lb, 5 lb, Custom' },
    { name: 'Number of Servings', type: 'select', options: '6-8 People, 10-15 People, 20-30 People, 40+ People' },
    { name: 'Cream/Frosting', type: 'select', options: 'Buttercream, Fondant, Whipped Cream, Ganache' },
    { name: 'Theme', type: 'text', options: '' },
    { name: 'Colours', type: 'text', options: '' },
    { name: 'Toppings', type: 'text', options: '' },
    { name: 'Message on Cake', type: 'text', options: '' }
  ],

  cupcake: [
    { name: 'Quantity', type: 'select', options: '6 pcs, 12 pcs, 18 pcs, 24 pcs, Custom' },
    { name: 'Sponge Flavour', type: 'select', options: 'Vanilla, Chocolate, Red Velvet, Strawberry, Oreo' },
    { name: 'Cream Flavour', type: 'select', options: 'Vanilla, Chocolate, Strawberry, Cream Cheese' },
    { name: 'Cream Colour', type: 'text', options: '' },
    { name: 'Filling', type: 'text', options: '' },
    { name: 'Chocolate Drizzle', type: 'select', options: 'Yes, No' },
    { name: 'Chocolate Chunks', type: 'select', options: 'Yes, No' },
    { name: 'Sprinkles', type: 'select', options: 'Yes, No' }
  ],

  cookie: [
    { name: 'Quantity', type: 'select', options: '6 pcs, 12 pcs, 18 pcs, 24 pcs, Custom' },
    { name: 'Cookie Flavour', type: 'select', options: 'Chocolate Chip, Double Chocolate, Sugar, Oatmeal, Peanut Butter' },
    { name: 'Cookie Type', type: 'select', options: 'Soft/Chewy, Crispy, Filled' },
    { name: 'Toppings', type: 'text', options: '' },
    { name: 'Chocolate Chips', type: 'select', options: 'Yes, No' },
    { name: 'Nuts', type: 'text', options: '' },
    { name: 'Filling', type: 'text', options: '' }
  ],

  donut: [
    { name: 'Quantity', type: 'select', options: '6 pcs, 12 pcs, 18 pcs, 24 pcs, Custom' },
    { name: 'Donut Flavour', type: 'select', options: 'Classic Yeast, Cake Donut, None' },
    { name: 'Frosting Flavour', type: 'select', options: 'Vanilla, Chocolate, Strawberry, Caramel, Maple' },
    { name: 'Chocolate Coating', type: 'select', options: 'None, White Chocolate, Dark Chocolate, Milk Chocolate' },
    { name: 'Sprinkles', type: 'select', options: 'Yes, No' },
    { name: 'Nuts', type: 'text', options: '' },
    { name: 'Other Toppings', type: 'text', options: 'Oreo Crumbs, KitKat Pieces, Kinder Topping, Ferrero Topping' }
  ],

  brownie: [
    { name: 'Quantity', type: 'select', options: '6 pcs, 12 pcs, 18 pcs, 24 pcs, Custom' },
    { name: 'Brownie Flavour', type: 'select', options: 'Fudge, Cakey, Blondie' },
    { name: 'Chocolate Type', type: 'select', options: 'Milk, Dark, White' },
    { name: 'Nuts', type: 'text', options: 'Walnut, Almond, None' },
    { name: 'Toppings', type: 'text', options: 'Oreo, Caramel Drizzle, Chocolate Chips, Ganache' }
  ]
};
