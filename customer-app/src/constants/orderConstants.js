// stores the order tracking stages, payment method (Cash on Delivery),
//  delivery charges for the Alizay Baking app. 
// It helps show order progress and calculate delivery fees.

// Order tracking timeline stages (from Placed to Delivered)
export const ORDER_STATUS = [
  {
    key: 'placed',
    label: 'Order Placed',
    emoji: '📋',
    description: 'Your order has been received'
  },
  {
    key: 'confirmed',
    label: 'Confirmed',
    emoji: '✅',
    description: 'Baker has confirmed your order'
  },
  {
    key: 'baking',
    label: 'Baking in Progress',
    emoji: '👨‍🍳',
    description: 'Your cake is being baked with love'
  },
  {
    key: 'decorating',
    label: 'Decorating',
    emoji: '🎨',
    description: 'Adding the finishing touches'
  },
  {
    key: 'out_for_delivery',
    label: 'Out for Delivery',
    emoji: '🚗',
    description: 'Your order is on the way!'
  },
  {
    key: 'delivered',
    label: 'Delivered',
    emoji: '🎉',
    description: 'Enjoy your delicious treat!'
  }
];

// Accepted payment method (Cash on Delivery only)
export const PAYMENT_METHODS = [
  {
    key: 'cod',
    label: 'Cash on Delivery',
    pickupLabel: 'Cash at Pickup',
    icon: '💵',
    description: 'Pay when you receive'
  }
];

// Standard delivery charge (PKR 150) and free delivery limit (PKR 3,000)
export const DELIVERY_CHARGES = {
  base: 150,
  description: 'Standard delivery within city',
  freeAbove: 3000,
  freeMessage: 'Free delivery on orders above PKR 3,000!'
};

// Statuses of an order that is still being worked on
export const ACTIVE_STATUSES = [
  'placed', 'awaiting_confirmation', 'waiting_for_approval', 'pending', 'confirmed', 'baking', 'decorating', 'out_for_delivery'
];

// A customer may only cancel before the bakery has accepted the order
export const CANCELLABLE_STATUSES = ['placed', 'waiting_for_approval', 'pending'];

// "out_for_delivery" -> "OUT FOR DELIVERY"
export const formatStatus = (status) => String(status || 'placed').replace(/_/g, ' ').toUpperCase();
