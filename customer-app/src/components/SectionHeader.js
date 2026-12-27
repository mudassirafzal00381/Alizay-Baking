// creates a section heading with an optional button 
// like See All or View More on the right side
// button works when clicked, and its color can change.
// title can also be displayed in uppercase.

// Imports
import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { COLORS } from '../constants/colors';

// Section header component
const SectionHeader = ({ title, actionLabel, onAction, uppercase, primaryAction }) => {
  return (
    <View style={styles.container}>
      {/* Left vertical bar and section title */}
      <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
        <View style={styles.verticalBar} />
        <Text style={[styles.title, uppercase && { textTransform: 'uppercase' }]}>{title}</Text>
      </View>
      {/* Optional "See All" or "View More" button on right */}
      {actionLabel && onAction && (
        <TouchableOpacity
          onPress={onAction}
          style={[styles.actionBtn, primaryAction && { backgroundColor: COLORS.primary }]}
        >
          <Text style={[styles.action, primaryAction && { color: COLORS.white }]}>
            {actionLabel}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

// Header row styles
const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  verticalBar: {
    width: 4,
    height: 22,
    backgroundColor: '#111827',
    marginRight: 10,
    borderRadius: 2
  },
  title: {
    flexShrink: 1, // large letters go to the next line
    fontSize: 20,
    fontWeight: '900',
    color: '#111827',
    letterSpacing: 0.5,
    textTransform: 'capitalize',
  },
  actionBtn: {
    marginLeft: 8,
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12
  },
  action: {
    fontSize: 12,
    color: '#111827',
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
});

// Export section header
export default SectionHeader;
