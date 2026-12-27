// u Pop-up customers write and submit a bakery review
// creates a review popup in the Alizay Baking app. 
// Customers can enter their name, product name,
//  give a 1–5 star rating and write a review. 
// When they submit, the review data is sent to the parent component
//  a loading spinner appears, the form clears and the popup closes.


// Imports
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Modal, ActivityIndicator, KeyboardAvoidingView, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';

// Review form popup component
const AddReviewModal = ({ visible, onClose, onSubmit }) => {
  // Form input and loading states
  const [userName, setUserName] = useState('');
  const [productName, setProductName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Send review data, clear form, and close popup
  const handleSubmit = async () => {
    if (loading) return;
    if (!userName.trim() || !comment.trim()) {
      setError('Please enter your name and your review.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await onSubmit({ userName: userName.trim(), productName: productName.trim(), rating, comment: comment.trim() });
      setUserName('');
      setProductName('');
      setRating(5);
      setComment('');
      onClose();
    } catch (e) {
      // Keep what the customer wrote so that they can try again
      setError(e.message || 'Failed to submit review. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // u Review popup layout
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior="padding">
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
          {/* Header with title and close button */}
          <View style={styles.header}>
            <Text style={styles.title}>Add a Review</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} disabled={loading}>
              <Ionicons name="close" size={24} color={COLORS.black} />
            </TouchableOpacity>
          </View>

          {/* Customer name input */}
          <Text style={styles.label}>Your Name</Text>
          <TextInput style={styles.input} value={userName} onChangeText={setUserName} placeholder="Enter your name" />

          {/* Optional product name input */}
          <Text style={styles.label}>Product Name (Optional)</Text>
          <TextInput style={styles.input} value={productName} onChangeText={setProductName} placeholder="e.g. Chocolate Cake" />

          {/* 5-star rating selector */}
          <Text style={styles.label}>Rating</Text>
          <View style={styles.starsContainer}>
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${star} ${star === 1 ? 'star' : 'stars'}`} key={star} onPress={() => setRating(star)}>
                <Ionicons name={star <= rating ? 'star' : 'star-outline'} size={32} color="#FBBF24" />
              </TouchableOpacity>
            ))}
          </View>

          {/* Written review input box */}
          <Text style={styles.label}>Review Detail</Text>
          <TextInput style={[styles.input, styles.textArea]} value={comment} onChangeText={setComment} placeholder="Write your experience..." multiline numberOfLines={4} />

          {error ? <Text style={{ color: COLORS.error, marginBottom: 8 }}>{error}</Text> : null}

          {/* Submit review button */}
          <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={loading}>
            {loading ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.submitText}>Submit Review</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// Modal styles
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: COLORS.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  title: { fontSize: 22, fontWeight: 'bold', color: COLORS.primaryDark },
  label: { fontSize: 14, fontWeight: 'bold', marginBottom: 8, color: COLORS.gray },
  input: { borderWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#f8fafc', borderRadius: 12, padding: 14, marginBottom: 16, fontSize: 16 },
  textArea: { height: 100, textAlignVertical: 'top' },
  starsContainer: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  submitBtn: { backgroundColor: COLORS.primary, padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 10, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 },
  submitText: { color: COLORS.white, fontWeight: 'bold', fontSize: 16 },
});

// Export modal component
export default AddReviewModal;
