// The back button of an Android phone goes one step back in a form, and only leaves it on the first step
import { useCallback } from 'react';
import { BackHandler, Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

export const useStepBack = (step, setStep, locked = false) => {
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android') return undefined; // only Android has this button
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (locked) return true; // while an order is being sent
      if (step <= 1) return false;
      setStep(step - 1);
      return true;
    });
    return () => listener.remove();
  }, [step, setStep, locked]));
};
