// Reporting a review (the stores ask for this wherever words of other people are shown).
// The bakery hears about it, and this phone no longer shows anything from that person.

import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';
import { askServer } from '../firebase/serverService';
import { confirmAction } from './dialog';
import { toNumber } from './pricing';

const KEY = '@hidden_reviews';
const MOST = 200;
const listeners = new Set();

const load = async () => {
  try {
    const list = JSON.parse(await AsyncStorage.getItem(KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};
// Older reviews do not say who wrote them
const nameOf = (review) => review.userId || review.id;

// Returns the reviews that this phone still shows, and the question behind "Report"
export const useReviews = (reviews) => {
  const [hidden, setHidden] = useState([]);
  useEffect(() => {
    let open = true;
    const refresh = () => load().then((list) => open && setHidden(list));
    refresh();
    listeners.add(refresh);
    return () => { open = false; listeners.delete(refresh); };
  }, []);

  const report = useCallback((review) => confirmAction({
    title: 'Report this review?',
    message: 'The bakery will look at it. You will not see reviews of this person any more.',
    confirmLabel: 'Report',
    onConfirm: async () => {
      await AsyncStorage.setItem(KEY, JSON.stringify([...(await load()), nameOf(review)].slice(-MOST))).catch(() => {});
      listeners.forEach((refresh) => refresh());
      try {
        await askServer('reportReview', { reviewId: review.id });
        Toast.show({ type: 'success', text1: 'Thank you', text2: 'The bakery will look at this review.' });
      } catch (error) {
        Toast.show({ type: 'error', text1: 'Hidden on this phone', text2: `But the bakery does not know yet. ${error.message}` });
      }
    },
  }), []);

  return { shown: reviews.filter((review) => !hidden.includes(nameOf(review))), report };
};

// Stars only from real, approved reviews. The numbers saved with older products were samples.
export const ratingOf = (reviews) => {
  const stars = reviews.map((review) => toNumber(review.rating)).filter((rating) => rating >= 1 && rating <= 5);
  return { count: stars.length, average: stars.length ? Math.round((stars.reduce((sum, one) => sum + one, 0) / stars.length) * 10) / 10 : 0 };
};
