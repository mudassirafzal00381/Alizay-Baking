// Lets code outside of the screens (contexts, App.js) open a screen
import { createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

export const openLogin = () => {
  if (navigationRef.isReady()) navigationRef.navigate('Login');
};
