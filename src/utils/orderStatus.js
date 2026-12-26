export const ORDER_STATUSES = [
  ['placed', 'Order Placed'],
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

export const FINAL_STATUSES = ['delivered', 'rejected', 'cancelled'];

export const statusLabel = (status) =>
  ORDER_STATUSES.find(([value]) => value === status)?.[1]
  || String(status || 'placed').replace(/_/g, ' ');

export const PAYMENT_METHODS_MAP = {
  cod: 'Cash on Delivery 💵'
};
export const paymentLabel = (method) => PAYMENT_METHODS_MAP[method] || PAYMENT_METHODS_MAP.cod;

// Message sent to the customer when the status of an order changes
export const getStatusMessage = (orderId, status) => {
  const shortId = orderId ? `#${orderId.slice(0, 8).toUpperCase()}` : '';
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
