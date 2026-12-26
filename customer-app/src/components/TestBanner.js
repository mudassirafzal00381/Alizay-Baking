// Reminds everyone that this copy of the app does not use the real bakery
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { database } from '../firebase/config';

const TestBanner = () => {
  const insets = useSafeAreaInsets();
  if (database === 'production') return null;
  return (
    <View style={[styles.box, { top: insets.top }]}>
      <Text style={styles.text}>Test database ({database})</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  box: { position: 'absolute', alignSelf: 'center', zIndex: 998, pointerEvents: 'none', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, backgroundColor: '#7a4b00' },
  text: { color: '#fff', fontSize: 10, fontWeight: '600' },
});

export default TestBanner;
