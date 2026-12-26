// The short number of an order, e.g. "#AB-1042". Orders from before the numbers show a part of their ID.
export const orderLabel = (order) =>
  `#${order?.orderNumber || String(order?.id || order?.orderId || '').slice(0, 8).toUpperCase() || 'N/A'}`;
