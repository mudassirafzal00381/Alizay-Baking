// The phone's own rating window after a delivered order. No question before it, no reward,
// and not again for four months. The phone decides itself whether it really shows the window.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';

const KEY = '@asked_for_rating';
const PAUSE = 120 * 24 * 3600 * 1000;

export const askForRating = async () => {
  try {
    if (Date.now() - Number((await AsyncStorage.getItem(KEY)) || 0) < PAUSE) return false;
    if (!(await StoreReview.hasAction())) return false; // not installed from a store
    await AsyncStorage.setItem(KEY, String(Date.now()));
    await StoreReview.requestReview();
    return true;
  } catch (error) {
    console.warn('The rating window could not be opened:', error?.message);
    return false;
  }
};
