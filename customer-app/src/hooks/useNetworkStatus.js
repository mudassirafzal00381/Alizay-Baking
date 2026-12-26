// Hook to check live internet connection status

// Imports
import { useState, useEffect } from 'react';
import NetInfo from '@react-native-community/netinfo';

// Track Wi-Fi/mobile connection and internet reachability
export const useNetworkStatus = () => {
  // Connection states
  const [isConnected, setIsConnected] = useState(true);
  const [isInternetReachable, setIsInternetReachable] = useState(true);

  // Check network now and listen for live changes
  useEffect(() => {
    // Check current network status
    NetInfo.fetch().then(state => {
      // null means "not known yet", which must not be shown as offline
      setIsConnected(state.isConnected !== false);
      setIsInternetReachable(state.isInternetReachable !== false);
    });

    // Listen for connection changes
    const unsubscribe = NetInfo.addEventListener(state => {
      // null means "not known yet", which must not be shown as offline
      setIsConnected(state.isConnected !== false);
      setIsInternetReachable(state.isInternetReachable !== false);
    });

    // Stop listening on unmount
    return () => {
      unsubscribe();
    };
  }, []);

  // Return live connection flags
  return { isConnected, isInternetReachable };
};
