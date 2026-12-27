// Landmark and Google Maps pin of an address, for the checkout and the saved addresses
import React from 'react';
import { Linking, StyleSheet, Text, TextInput, TouchableOpacity } from 'react-native';
import COLORS from '../constants/colors';

export const MAP_PROBLEM = 'This is not a Google Maps link. In Google Maps open your place, tap Share and copy the link.';

const AddressExtras = ({ landmark, mapLink, onLandmark, onMapLink, problem, labelStyle, inputStyle, errorStyle }) => (
  <>
    <Text style={labelStyle}>Landmark (optional)</Text>
    <TextInput style={inputStyle} value={landmark} onChangeText={onLandmark} maxLength={150} placeholder="e.g. Opposite the school" />

    <Text style={labelStyle}>Google Maps link (optional)</Text>
    <TextInput style={[inputStyle, problem && errorStyle]} value={mapLink} onChangeText={onMapLink} maxLength={1000} autoCapitalize="none" autoCorrect={false} placeholder="https://maps.app.goo.gl/..." />
    {problem ? <Text style={styles.problem}>{MAP_PROBLEM}</Text> : null}
    <TouchableOpacity accessibilityRole="link" onPress={() => Linking.openURL('https://www.google.com/maps').catch(() => { })} style={styles.open}>
      <Text style={styles.openText}>Open Google Maps</Text>
    </TouchableOpacity>
    <Text style={styles.help}>Press and hold on your house, tap Share, copy the link and paste it here. The rider finds you faster.</Text>
  </>
);

const styles = StyleSheet.create({
  problem: { fontSize: 13, color: COLORS.error, marginBottom: 6 },
  open: { alignSelf: 'flex-start', paddingVertical: 8 },
  openText: { fontSize: 14, fontWeight: '600', color: COLORS.primaryDark, textDecorationLine: 'underline' },
  help: { fontSize: 13, color: COLORS.gray, lineHeight: 18, marginBottom: 12 },
});
export default AddressExtras;
