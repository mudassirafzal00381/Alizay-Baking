// Saved Address , back ,
// name, phone ,adress 
// edit ,del

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, Modal, TextInput, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import COLORS from '../../../constants/colors';
import { SIZES, SHADOWS } from '../../../constants/theme';
import GlassCard from '../../../components/GlassCard';
import Toast from 'react-native-toast-message';
import { useAuth } from '../../../context/AuthContext';
import { deleteAddress, subscribeToAddresses, updateAddress } from '../../../firebase/addressService';
import { normalizePhone, PHONE_ERROR } from '../../../utils/validation';
import { confirmAction } from '../../../utils/dialog';
import { areasOf, readMapLink } from '../../../utils/delivery';
import { useShopSettings } from '../../../hooks/useShopSettings';
import AddressExtras, { MAP_PROBLEM } from '../../../components/AddressExtras';
import Choices from '../../../components/Choices';
import { needsLogin } from '../../../components/LoginPrompt';


function SavedAddressesScreen() {

  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const uid = currentUser?.uid || null;
  const areas = areasOf(useShopSettings());
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reload, setReload] = useState(0);
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [editingAddress, setEditingAddress] = useState(null);

  // Show the saved addresses of this account, live. Pulling down connects again.
  useEffect(() => {
    if (!uid) {
      setAddresses([]);
      setLoading(false);
      return undefined;
    }
    return subscribeToAddresses(uid, (list) => {
      setAddresses(list);
      setLoading(false);
      setRefreshing(false);
    }, (e) => {
      console.error('Failed to load addresses', e);
      Toast.show({ type: 'error', text1: 'Error loading addresses' });
      setLoading(false);
      setRefreshing(false);
    });
  }, [uid, reload]);

  const onRefresh = () => {
    setRefreshing(true);
    setReload(count => count + 1);
  };

  //ask for Confirm and delete ,saved address ,screen update
  const handleDelete = (id) => {
    confirmAction({
      title: 'Delete Address',
      message: 'Are you sure you want to remove this saved address?',
      confirmLabel: 'Delete',
      onConfirm: async () => {
        try {
          await deleteAddress(uid, id);
          Toast.show({ type: 'success', text1: 'Address removed' });
        } catch (e) {
          console.error('Failed to save addresses', e);
          Toast.show({ type: 'error', text1: 'Failed to delete address' });
        }
      }
    });
  };

  // Open edit address popup modal
  const handleEditPress = (addr) => {
    setEditingAddress({ ...addr });
    setIsEditModalVisible(true);
  };

  // Validate and save edited address
  const handleSaveEdit = async () => {
    const clean = {
      ...editingAddress,
      fullName: (editingAddress.fullName || '').trim(),
      address: (editingAddress.address || '').trim(),
      city: (editingAddress.city || '').trim(),
      phone: normalizePhone(editingAddress.phone),
      mapLink: readMapLink(editingAddress.mapLink)
    };
    if (!clean.fullName || !clean.address || !clean.city) {
      Toast.show({ type: 'error', text1: 'All fields are required' });
      return;
    }
    if (!clean.phone) {
      Toast.show({ type: 'error', text1: 'Invalid Phone Number', text2: PHONE_ERROR });
      return;
    }

    if (editingAddress.mapLink?.trim() && !clean.mapLink) {
      Toast.show({ type: 'error', text1: 'Google Maps Link', text2: MAP_PROBLEM });
      return;
    }

    try {
      await updateAddress(uid, clean);
      setIsEditModalVisible(false);
      setEditingAddress(null);
      Toast.show({ type: 'success', text1: 'Address updated' });
    } catch (e) {
      console.error('Failed to update address', e);
      Toast.show({ type: 'error', text1: 'Failed to update address' });
    }
  };

  // displays the details of one saved address
  const renderAddressCard = ({ item }) => (
    <GlassCard style={styles.addressCard}>
      <View style={styles.addressHeader}>
        <View style={styles.addressIconBg}>
          <Ionicons name="location" size={20} color={COLORS.primaryDark} />
        </View>
        <Text style={styles.addressName} numberOfLines={1}>{item.fullName}</Text>
        <View style={styles.actionButtons}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Edit address" onPress={() => handleEditPress(item)} style={styles.iconBtn}>
            <Ionicons name="pencil-outline" size={20} color={COLORS.primary} />
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Delete address" onPress={() => handleDelete(item.id)} style={styles.iconBtn}>
            <Ionicons name="trash-outline" size={20} color={COLORS.error} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.addressDivider} />

      <View style={styles.addressRow}>
        <Ionicons name="call-outline" size={16} color={COLORS.gray} style={styles.infoIcon} />
        <Text style={styles.addressText}>{item.phone}</Text>
      </View>
      <View style={styles.addressRow}>
        <Ionicons name="map-outline" size={16} color={COLORS.gray} style={styles.infoIcon} />
        <Text style={styles.addressText}>{item.address}</Text>
      </View>
      <View style={styles.addressRow}>
        <Ionicons name="business-outline" size={16} color={COLORS.gray} style={styles.infoIcon} />
        <Text style={styles.addressText}>{[item.area, item.city].filter(Boolean).join(', ')}</Text>
      </View>
      {item.landmark ? (
        <View style={styles.addressRow}>
          <Ionicons name="flag-outline" size={16} color={COLORS.gray} style={styles.infoIcon} />
          <Text style={styles.addressText}>{item.landmark}</Text>
        </View>
      ) : null}
    </GlassCard>
  );

  // Show message when no addresses
  const renderEmptyComponent = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="location-outline" size={80} color={COLORS.lightGray} />
      <Text style={styles.emptyTitle}>No Saved Addresses</Text>
      <Text style={styles.emptySubtitle}>Addresses you use during checkout will be saved here automatically.</Text>
    </View>
  );

  // UI
  // TEXT
  // back

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Top header with back button */}
      <View style={styles.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Saved Address</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Saved addresses list /records*/}
      {/* not chanhe here  */}
      <FlatList
        data={addresses}
        keyExtractor={(item) => item.id}
        renderItem={renderAddressCard}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={!loading ? renderEmptyComponent : null}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
        }
      />

      {/* Edit address popup modal form */}
      <Modal
        visible={isEditModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsEditModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Edit Address</Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Full Name</Text>
              <TextInput
                style={styles.input}
                value={editingAddress?.fullName || ''}
                onChangeText={(text) => setEditingAddress({ ...editingAddress, fullName: text })}
                placeholder="John Doe"
              />

              <Text style={styles.inputLabel}>Phone Number</Text>
              <TextInput
                style={styles.input}
                value={editingAddress?.phone || ''}
                onChangeText={(text) => setEditingAddress({ ...editingAddress, phone: text })}
                placeholder="03001234567"
                keyboardType="phone-pad"
              />

              <Text style={styles.inputLabel}>Street Address</Text>
              <TextInput
                style={styles.input}
                value={editingAddress?.address || ''}
                onChangeText={(text) => setEditingAddress({ ...editingAddress, address: text })}
                placeholder="House 1, Street 2"
                multiline
              />

              <Text style={styles.inputLabel}>City</Text>
              <TextInput
                style={styles.input}
                value={editingAddress?.city || ''}
                onChangeText={(text) => setEditingAddress({ ...editingAddress, city: text })}
                placeholder="Lahore"
              />

              {areas.length > 0 && (
                <>
                  <Text style={styles.inputLabel}>Delivery Area</Text>
                  <Choices options={areas.map(({ name }) => ({ value: name, label: name }))} value={editingAddress?.area || ''} onChange={(area) => setEditingAddress({ ...editingAddress, area })} />
                </>
              )}
              <AddressExtras
                landmark={editingAddress?.landmark || ''} mapLink={editingAddress?.mapLink || ''}
                onLandmark={(landmark) => setEditingAddress({ ...editingAddress, landmark })} onMapLink={(mapLink) => setEditingAddress({ ...editingAddress, mapLink })}
                labelStyle={styles.inputLabel} inputStyle={styles.input}
              />
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setIsEditModalVisible(false)}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSaveBtn} onPress={handleSaveEdit}>
                <Text style={styles.modalSaveText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
// css
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: SIZES.spacingMd, paddingVertical: SIZES.spacingSm,
  },
  backBtn: { padding: 8 },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.primaryDark },

  listContainer: { padding: SIZES.spacingLg, paddingBottom: SIZES.spacingXl, flexGrow: 1 },

  addressCard: { marginBottom: SIZES.spacingLg, padding: SIZES.spacingMd },
  addressHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: SIZES.spacingSm },
  addressIconBg: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(178, 76, 110, 0.1)', justifyContent: 'center', alignItems: 'center', marginRight: SIZES.spacingMd },
  addressName: { flex: 1, fontSize: 16, fontWeight: 'bold', color: COLORS.black },
  actionButtons: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { padding: 8, marginLeft: 4 },

  addressDivider: { height: 1, backgroundColor: COLORS.lightGray, marginVertical: SIZES.spacingSm, opacity: 0.5 },

  addressRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: SIZES.spacingSm },
  infoIcon: { marginRight: SIZES.spacingSm, marginTop: 2 },
  addressText: { flex: 1, fontSize: 14, color: COLORS.black, lineHeight: 20 },

  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 60, paddingHorizontal: SIZES.spacingXl },
  emptyTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.black, marginTop: SIZES.spacingLg, marginBottom: SIZES.spacingSm },
  emptySubtitle: { fontSize: 14, color: COLORS.gray, textAlign: 'center', lineHeight: 22 },

  // Modal styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: SIZES.radiusXl,
    borderTopRightRadius: SIZES.radiusXl,
    padding: SIZES.spacingLg,
    maxHeight: '80%'
  },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.primaryDark, marginBottom: SIZES.spacingLg, textAlign: 'center' },
  inputLabel: { fontSize: 14, fontWeight: '600', color: COLORS.gray, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.lightGray,
    borderRadius: SIZES.radiusMd,
    padding: 12,
    fontSize: 16,
    color: COLORS.black,
    marginBottom: SIZES.spacingMd,
    backgroundColor: COLORS.background
  },
  modalActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: SIZES.spacingLg, marginBottom: SIZES.spacingXl },
  modalCancelBtn: { flex: 1, paddingVertical: 14, alignItems: 'center', borderRadius: SIZES.radiusLg, backgroundColor: COLORS.lightGray, marginRight: 8 },
  modalCancelText: { fontSize: 16, fontWeight: 'bold', color: COLORS.gray },
  modalSaveBtn: { flex: 1, paddingVertical: 14, alignItems: 'center', borderRadius: SIZES.radiusLg, backgroundColor: COLORS.primary, marginLeft: 8 },
  modalSaveText: { fontSize: 16, fontWeight: 'bold', color: COLORS.white },
});

export default needsLogin(SavedAddressesScreen, { icon: 'location-outline', title: 'Saved Address', text: 'Log in to save your addresses for the next order.' });
