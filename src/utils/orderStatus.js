export const ORDER_STATUSES = [
  ['placed', 'Order Placed'],
  ['awaiting_confirmation', 'Awaiting Confirmation'],
  ['waiting_for_approval', 'Waiting for Approval'],
  ['pending', 'Pending'],
  ['confirmed', 'Confirmed'],
  ['baking', 'Baking'],
  ['decorating', 'Decorating'],
  ['out_for_delivery', 'Out for Delivery'],
  ['delivered', 'Delivered'],
  ['rejected', 'Rejected'],
  ['cancelled', 'Cancelled'],
];

// A guest or a deleted account has no chat and gets no notifications
export const hasAccount = (order) => Boolean(order.userId) && !['guest', 'deleted'].includes(order.userId);

export const FINAL_STATUSES = ['delivered', 'rejected', 'cancelled'];

export const statusLabel = (status) =>
  ORDER_STATUSES.find(([value]) => value === status)?.[1]
  || String(status || 'placed').replace(/_/g, ' ');

// The short number of an order or request. Older ones have no number: part of their ID is shown.
export const orderCode = (order) => order?.orderNumber || String(order?.id || '').slice(0, 8).toUpperCase();

// "New" until somebody of the bakery has opened it
export const isNewOrder = (order) =>
  !order.openedAt && ['placed', 'awaiting_confirmation', 'waiting_for_approval', 'pending', 'pending_review'].includes(order.status || 'placed');

export const PAYMENT_METHODS_MAP = {
  cod: 'Cash on Delivery 💵'
};
export const paymentLabel = (order) => (order.fulfillmentType === 'pickup' ? 'Cash at Pickup 💵' : PAYMENT_METHODS_MAP[order.paymentMethod] || PAYMENT_METHODS_MAP.cod);

// Message sent to the customer when the status of an order changes
export const getStatusMessage = (order, status) => {
  const shortId = `#${orderCode(order)}`;
  switch (status) {
    case 'confirmed':
      return { title: 'Order Confirmed! 👨‍🍳', body: `Your order ${shortId} has been confirmed and is being prepared.` };
    case 'baking':
      return { title: 'Order is Baking! 🥣', body: `Our bakers are now preparing your order ${shortId}.` };
    case 'decorating':
      return { title: 'Order is Decorating! 🎨', body: `Your order ${shortId} is being beautifully decorated.` };
    case 'out_for_delivery':
      return { title: 'Order Out for Delivery! 🚚', body: `Your order ${shortId} is on its way to you.` };
    case 'delivered':
      return { title: 'Order Delivered! 🎉', body: `Your order ${shortId} has been successfully delivered. Enjoy!` };
    case 'rejected':
      return { title: 'Order Rejected ❌', body: `Your order ${shortId} was rejected by the bakery.` };
    case 'cancelled':
      return { title: 'Order Cancelled ❌', body: `Your order ${shortId} has been cancelled.` };
    case 'pending':
      return { title: 'Order Pending ⏳', body: `Your order ${shortId} is pending review/payment.` };
    default:
      return { title: 'Order Status Update 📦', body: `The status of your order ${shortId} is now: ${statusLabel(status)}.` };
  }
};
