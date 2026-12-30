import { toNumber } from './pricing.js';

// Stars only from real, approved reviews. The numbers saved with older products were samples.
export const ratingOf = (reviews) => {
  const stars = reviews.map((review) => toNumber(review.rating)).filter((rating) => rating >= 1 && rating <= 5);
  return { count: stars.length, average: stars.length ? Math.round((stars.reduce((sum, one) => sum + one, 0) / stars.length) * 10) / 10 : 0 };
};
