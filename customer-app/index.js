// prepares the mobile app and starts it. 
// It imports the required tools,
//  creates a backup for InteractionManager, 
// hides an animation warning
// Finally, opens and starts the app on the mobile.

// Import gestures, ReactNative, and Expo
require('react-native-gesture-handler');
const ReactNative = require('react-native');
const { registerRootComponent } = require('expo');

// Create InteractionManager backup for navigation
// this objcct property name
const interactionManagerShim = {
  runAfterInteractions: (task) => {
    let cancelled = false;

    // Execute task after short delay
    const timeoutId = setTimeout(() => {
      if (!cancelled) {
        if (typeof task === 'function') {
          task();
        } else if (task && typeof task.gen === 'function') {
          task.gen();
        }
      }
    }, 0);

    // then /done method handle suces failure 
    return {
      then: (onFulfilled, onRejected) => Promise.resolve().then(onFulfilled, onRejected),
      done: (onFulfilled, onRejected) => Promise.resolve().then(onFulfilled, onRejected),
      // Creates a function to cancel the scheduled task.
      cancel: () => {
        cancelled = true;
        // Stops the scheduled timer from running.
        clearTimeout(timeoutId);
      },
    };
  },
  // Interaction handle and event placeholders
  // propertynames ,return
  createInteractionHandle: () => 1,
  clearInteractionHandle: () => { },
  setDeadline: () => { },
  Events: {
    interactionComplete: 'interactionComplete',
    interactionStart: 'interactionStart',
  },
  addListener: () => ({ remove: () => { } }),
};


// Attach InteractionManager to React Native
try {
  Object.defineProperty(ReactNative, 'InteractionManager', {
    configurable: true,
    enumerable: true,
    writable: true,
    value: interactionManagerShim,
  });
} catch (e) {

}

// Hide layout animation warning message
try {
  if (ReactNative.UIManager) {
    ReactNative.UIManager.setLayoutAnimationEnabledExperimental = () => { };
  }
} catch (e) {

}

// Import main App screen component
const App = require('./App').default;

// Start and register mobile app
registerRootComponent(App);
