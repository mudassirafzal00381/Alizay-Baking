// Categories and quick buttons for the time before the bakery has saved its own.
// No sample products, offers or reviews: the app may only show what the bakery really has.

// Default bakery categories grid
export const CATEGORIES = [
  { id: 'c1', name: 'Cake', emoji: '🎂', color: '#87CEEB' },
  { id: 'c2', name: 'cup cake', emoji: '🧁', color: '#F9A8D4' },
  { id: 'c3', name: 'donuts', emoji: '🍩', color: '#FBBF24' },
  { id: 'c4', name: 'Custom cakes', emoji: '🎨', image: 'custom_cake.png', color: '#34D399' },
  { id: 'c5', name: 'Wedding Cakes', emoji: '💍', image: 'pink_wedding_cake.png', color: '#F472B6' },
  { id: 'c6', name: 'Brownies', emoji: '🍫', image: 'tasty_brownie.png', color: '#D2B48C' },
  { id: 'c7', name: 'Anniversary Cake', emoji: '🎉', image: 'anniversary_cake.png', color: '#E2E8F0' },
  { id: 'c8', name: 'Vanilla Cake', emoji: '🍰', image: 'vanilla_cake.png', color: '#FEF08A' },
  { id: 'c9', name: 'Baby Cake', emoji: '🍼', image: 'baby_cake.png', color: '#BFDBFE' },
  { id: 'c10', name: 'Chocolate Cake', emoji: '🍫', image: 'chocolate_cake.png', color: '#78350F' },
  { id: 'c11', name: 'Red Velvet Cake', emoji: '🍰', image: 'red_velvet_cake.png', color: '#991B1B' },
  { id: 'c12', name: 'Cookies', emoji: '🍪', image: 'cookies.png', color: '#D97706' }
];

// Occasion quick-action buttons on Home screen
export const QUICK_ACTIONS = [
  { id: 'qa1', label: 'Birthday Cakes', emoji: '🎉', category: 'Cake' },
  { id: 'qa2', label: 'Wedding Cakes', emoji: '🎂', category: 'Wedding Cakes' },
  { id: 'qa3', label: 'Engagement Cakes', emoji: '💖', category: 'Wedding Cakes' },
  { id: 'qa4', label: 'Graduation Cakes', emoji: '🎓', category: 'Cake' },
  { id: 'qa5', label: 'Good Wishes', emoji: '🌸', category: 'Cake' },
  { id: 'qa6', label: 'Build Your Cake', emoji: '🎂', category: 'custom_builder' },
];
