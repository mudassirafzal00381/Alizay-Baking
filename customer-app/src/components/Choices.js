// One choice out of a few, as buttons: delivery areas and time slots
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import COLORS from '../constants/colors';

// `options`: { value, label, note, disabled }
const Choices = ({ options, value, onChange, problem }) => (
  <View style={[styles.list, problem && styles.problem]}>
    {options.map((option) => {
      const chosen = option.value === value;
      return (
        <TouchableOpacity
          key={option.value}
          accessibilityRole="radio"
          accessibilityState={{ checked: chosen, disabled: Boolean(option.disabled) }}
          disabled={option.disabled}
          onPress={() => onChange(option.value)}
          style={[styles.option, chosen && styles.chosen, option.disabled && styles.disabled]}
        >
          <Text style={[styles.label, chosen && styles.chosenText]}>{option.label}</Text>
          {option.note ? <Text style={[styles.note, chosen && styles.chosenText]}>{option.note}</Text> : null}
        </TouchableOpacity>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  problem: { borderWidth: 1, borderColor: COLORS.error, borderRadius: 12, padding: 6 },
  option: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: COLORS.lightGray, backgroundColor: COLORS.white, maxWidth: '100%' },
  chosen: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  disabled: { opacity: 0.45 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.black },
  note: { fontSize: 12, color: COLORS.gray, marginTop: 2 },
  chosenText: { color: COLORS.white },
});
export default Choices;
