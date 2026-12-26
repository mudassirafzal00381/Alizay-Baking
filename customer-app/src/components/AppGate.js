// The bakery can pause the app or ask for an update (admin panel: Settings > Mobile app).
// When the settings cannot be loaded the app simply stays open.

import React, { useEffect, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';
import COLORS from '../constants/colors';
import { APP_VERSION, isOlder } from '../utils/version';
import { showAlert } from '../utils/dialog';
import EmptyState from './EmptyState';

const AppGate = ({ children }) => {
  const [settings, setSettings] = useState({});
  useEffect(() => onSnapshot(doc(db, 'settings', 'app'), (saved) => setSettings(saved.data() || {}), (error) => console.warn('App settings:', error?.message)), []);

  if (settings.maintenance === true) {
    return (
      <View style={styles.container}>
        <EmptyState icon="construct-outline" title="We will be back soon" subtitle={settings.maintenanceMessage || 'The app is being looked after. Please try again in a little while.'} />
      </View>
    );
  }

  const isIos = Platform.OS === 'ios';
  const link = isIos ? settings.iosLink : settings.androidLink;
  // Without a link to the store nobody could update, so nobody is locked out
  if (link && isOlder(APP_VERSION, isIos ? settings.minVersionIos : settings.minVersionAndroid)) {
    const openStore = () => Linking.openURL(link).catch(() => showAlert('Notice', 'Please open the store on your phone and search for Alizay Baking.'));
    return (
      <View style={styles.container}>
        <EmptyState icon="cloud-download-outline" title="Please update the app" subtitle="This version is too old to order safely. The update is free and takes a minute." buttonLabel="Update Now" onButtonPress={openStore} />
      </View>
    );
  }
  return children;
};

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: COLORS.white } });

export default AppGate;
