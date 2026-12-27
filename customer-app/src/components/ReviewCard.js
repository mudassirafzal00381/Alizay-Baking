// displays a customer review card 
// with the customer's initials, name, date, and review comment

import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { COLORS } from '../constants/colors';
import { formatTimeAgo } from '../utils/date';

// Review card component
const ReviewCard = ({ review, onReport }) => {
  return (
    <View style={styles.cardContainer}>
      <View style={styles.card}>

        {/* Top row: initials circle, customer name, and date */}
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.initials}>{review.userInitials || 'U'}</Text>
          </View>
          <View style={styles.nameContainer}>
            <Text style={styles.userName} numberOfLines={1}>{review.userName || 'Anonymous'}</Text>
            <Text style={styles.dateText}>{formatTimeAgo(review.createdAt) || 'Recent'}</Text>
          </View>
        </View>

        {/* Customer review message */}
        <Text style={styles.comment} numberOfLines={4}>
          {review.comment}
        </Text>

        {onReport && (
          <TouchableOpacity accessibilityRole="button" onPress={() => onReport(review)} style={styles.reportBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={styles.reportText}>Report</Text>
          </TouchableOpacity>
        )}

      </View>
    </View>
  );
};

// Review card styles
const styles = StyleSheet.create({
  cardContainer: {
    width: 310,
    marginRight: 16,
    marginVertical: 12,
    borderRadius: 20,
    backgroundColor: COLORS.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  card: {
    padding: 24,
    borderRadius: 20,
    backgroundColor: COLORS.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  reportBtn: {
    alignSelf: 'flex-end',
    marginTop: 10,
  },
  reportText: {
    fontSize: 12,
    color: COLORS.gray,
    textDecorationLine: 'underline',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#fff7ed',
    borderWidth: 1,
    borderColor: '#ffedd5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  initials: {
    color: COLORS.primaryDark,
    fontWeight: '800',
    fontSize: 18,
  },
  nameContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  userName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1e293b',
    marginBottom: 4,
  },
  dateText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  comment: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 24,
    fontStyle: 'normal',
    letterSpacing: 0.2,
  },
});

// Export review card
export default ReviewCard;
