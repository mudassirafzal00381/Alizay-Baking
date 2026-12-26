// The admin panel saves `stock`; older products only have `isAvailable`.
// A product with neither is treated as available.
export const isInStock = (product) => {
  if (!product || product.isAvailable === false) return false;
  if (product.stock === undefined || product.stock === null || product.stock === '') return true;
  return Number(product.stock) > 0;
};
