//  ACCOUNT & profile, name, phone ,edit &
//  Orders/Wishlist/Recent buttons &  Logout)
// not after click order .. ,save adress ..
// css
import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Dimensions, KeyboardAvoidingView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Toast from 'react-native-toast-message';
import { useAuth } from '../../../context/AuthContext';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../../../firebase/config';
import COLORS from '../../../constants/colors';
import { SIZES, SHADOWS } from '../../../constants/theme';
import GlassCard from '../../../components/GlassCard';
import { normalizePhone, PHONE_ERROR } from '../../../utils/validation';
import { confirmAction } from '../../../utils/dialog';
import { Ionicons } from '@expo/vector-icons';


const { width } = Dimensions.get('window');

export default function AccountScreen() {
  // Navigation , user info unavailable guest info ,recent 
  const navigation = useNavigation();
  const { currentUser, userData, logout } = useAuth() || { currentUser: { uid: 'guest' }, userData: { name: 'Guest', email: '', phone: '' }, logout: () => { } };

  // Profile edit form states-initially 
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Open the form with the profile as it is now
  const handleStartEdit = () => {
    setEditName(userData?.name || '');
    setEditPhone(userData?.phone || '');
    setIsEditing(true);
  };

  // Save updated name and phone
  const handleSaveProfile = async () => {
    if (!currentUser || currentUser.uid === 'guest') return;

    if (isSaving) return;
    if (editName.trim().length < 3) {
      Toast.show({ type: 'error', text1: 'Error', text2: 'Please enter your full name' });
      return;
    }
    const cleanPhone = normalizePhone(editPhone);
    if (!cleanPhone) {
      Toast.show({ type: 'error', text1: 'Error', text2: PHONE_ERROR });
      return;
    }

    setIsSaving(true);
    try {
      await setDoc(doc(db, 'users', currentUser.uid), { name: editName.trim(), phone: cleanPhone }, { merge: true });
      setIsEditing(false);
      Toast.show({ type: 'success', text1: 'Account updated successfully' });
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to update profile' });
    } finally {
      setIsSaving(false);
    }
  };

  // Confirm and log out customer
  const handleLogout = () => {
    confirmAction({
      title: 'Logout',
      message: 'Are you sure you want to logout?',
      confirmLabel: 'Logout',
      // App.js goes back to Home by itself once the account is signed out
      onConfirm: () => logout?.()
    });
  };

  // Gets the first two initials of a person's name.
  const getInitials = (name) => {
    if (!name) return 'U';
    return name.trim().split(/\s+/).map(n => n[0]).join('').toUpperCase().substring(0, 2);
  };

  // UI
  // TEXT 
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Account</Text>
        <View style={styles.headerUnderline} />
      </View>
      {/* SCROLL */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        {/* PROFILE SECTION: Shows user avatar, name, phone, and edit form */}
        <View style={styles.profileSection}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{getInitials(userData?.name)}</Text>
            </View>
            {/* EDIT SHOW ,NO EDIT  */}
            {/* Creates a button that starts editing when tapped. */}
            {!isEditing && currentUser && (
              <TouchableOpacity accessibilityLabel="Edit profile" style={styles.editAvatarBtn} onPress={handleStartEdit}>
                <Ionicons name="pencil" size={16} color={COLORS.white} />
              </TouchableOpacity>
            )}
          </View>

          {/*  profile edit form  */}
          {isEditing ? (
            <View style={styles.editForm}>
              <TextInput style={styles.editInput} value={editName} onChangeText={setEditName} placeholder="Full Name" placeholderTextColor={COLORS.gray} />
              <TextInput style={styles.editInput} value={editPhone} onChangeText={setEditPhone} placeholder="Phone Number" keyboardType="phone-pad" placeholderTextColor={COLORS.gray} />
              <View style={styles.editActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setIsEditing(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSaveProfile} disabled={isSaving}>
                  <Text style={styles.saveBtnText}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            // no profile ,guest data 
            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>{userData?.name || 'Guest User'}</Text>
              <Text style={styles.profilePhone}>{currentUser ? userData?.phone || 'No phone added' : 'Log in to order and to follow your orders'}</Text>
            </View>
          )}
        </View>

        {/* Orders, Wishlist, and Recent items cards  */}
        <View style={styles.quickActionsContainer}>
          <TouchableOpacity style={styles.actionBox} onPress={() => navigation.navigate('OrderHistoryScreen')}>
            <View style={[styles.iconWrapper, { backgroundColor: 'rgba(254, 211, 135, 0.2)' }]}>
              <Ionicons name="cube" size={26} color={COLORS.accent} />
            </View>
            <Text style={styles.actionLabel}>Orders</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionBox} onPress={() => navigation.navigate('FavoritesScreen')}>
            <View style={[styles.iconWrapper, { backgroundColor: 'rgba(219, 112, 147, 0.15)' }]}>
              <Ionicons name="heart" size={26} color={COLORS.primary} />
            </View>
            <Text style={styles.actionLabel}>Wishlist</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionBox} onPress={() => navigation.navigate('RecentlyViewedScreen')}>
            <View style={[styles.iconWrapper, { backgroundColor: 'rgba(58, 154, 217, 0.15)' }]}>
              <Ionicons name="time" size={26} color={COLORS.secondary} />
            </View>
            <Text style={styles.actionLabel}>Recent</Text>
          </TouchableOpacity>
        </View>

        {/*  Saved Address, FAQs, Terms, and Privacy */}
        <GlassCard style={styles.settingsCard}>

          <TouchableOpacity style={styles.settingRow} onPress={() => navigation.navigate('SavedAddressesScreen')}>
            <View style={[styles.settingIconBg, { backgroundColor: 'rgba(58, 154, 217, 0.15)' }]}>
              <Ionicons name="location" size={20} color={COLORS.secondary} />
            </View>
            <Text style={styles.settingLabel}>Saved Address</Text>
            <Ionicons name="chevron-forward" size={20} color={COLORS.primaryDark} />
          </TouchableOpacity>
          <View style={styles.settingDivider} />

          <TouchableOpacity style={styles.settingRow} onPress={() => navigation.navigate('FAQScreen')}>
            <View style={[styles.settingIconBg, { backgroundColor: 'rgba(254, 211, 135, 0.25)' }]}>
              <Ionicons name="help-circle" size={20} color="#e59800" />
            </View>
            <Text style={styles.settingLabel}>FAQs & Support</Text>
            <Ionicons name="chevron-forward" size={20} color={COLORS.primaryDark} />
          </TouchableOpacity>
          <View style={styles.settingDivider} />

          <TouchableOpacity style={styles.settingRow} onPress={() => navigation.navigate('TermsScreen')}>
            <View style={[styles.settingIconBg, { backgroundColor: 'rgba(142, 142, 147, 0.15)' }]}>
              <Ionicons name="document-text" size={20} color={COLORS.gray} />
            </View>
            <Text style={styles.settingLabel}>Terms & Conditions</Text>
            <Ionicons name="chevron-forward" size={20} color={COLORS.primaryDark} />
          </TouchableOpacity>
          <View style={styles.settingDivider} />

          <TouchableOpacity style={styles.settingRow} onPress={() => navigation.navigate('PrivacyScreen')}>
            <View style={[styles.settingIconBg, { backgroundColor: 'rgba(178, 76, 110, 0.15)' }]}>
              <Ionicons name="lock-closed" size={20} color={COLORS.primaryDark} />
            </View>
            <Text style={styles.settingLabel}>Privacy Policy</Text>
            <Ionicons name="chevron-forward" size={20} color={COLORS.primaryDark} />
          </TouchableOpacity>

          {currentUser && (
            <>
              <View style={styles.settingDivider} />
              <TouchableOpacity style={styles.settingRow} onPress={() => navigation.navigate('NotificationSettingsScreen')}>
                <View style={[styles.settingIconBg, { backgroundColor: 'rgba(219, 112, 147, 0.15)' }]}>
                  <Ionicons name="notifications" size={20} color={COLORS.primary} />
                </View>
                <Text style={styles.settingLabel}>Notifications</Text>
                <Ionicons name="chevron-forward" size={20} color={COLORS.primaryDark} />
              </TouchableOpacity>
              <View style={styles.settingDivider} />
              <TouchableOpacity style={styles.settingRow} onPress={() => navigation.navigate('DeleteAccountScreen')}>
                <View style={[styles.settingIconBg, { backgroundColor: 'rgba(255, 59, 48, 0.12)' }]}>
                  <Ionicons name="trash" size={20} color={COLORS.error} />
                </View>
                <Text style={styles.settingLabel}>Delete My Account</Text>
                <Ionicons name="chevron-forward" size={20} color={COLORS.primaryDark} />
              </TouchableOpacity>
            </>
          )}
        </GlassCard>

        {/* LOGOUT BUTTON: Logs out current customer. Visitors can log in or create an account. */}
        {currentUser ? (
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={22} color={COLORS.primary} style={{ marginRight: 8 }} />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        ) : (
          <>
            <TouchableOpacity style={[styles.logoutBtn, { marginBottom: SIZES.spacingMd }]} onPress={() => navigation.navigate('Login')}>
              <Ionicons name="log-in-outline" size={22} color={COLORS.primary} style={{ marginRight: 8 }} />
              <Text style={styles.logoutText}>Login</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.logoutBtn} onPress={() => navigation.navigate('SignUp')}>
              <Text style={styles.logoutText}>Create Account</Text>
            </TouchableOpacity>
          </>
        )}

      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// CSS
// Account screen UI styles
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  header: {
    paddingHorizontal: SIZES.spacingLg,
    paddingVertical: SIZES.spacingMd,
    paddingTop: 24,
    alignItems: 'center'
  },
  headerTitle: { fontSize: 28, fontWeight: '800', color: COLORS.black, letterSpacing: 0.5 },
  headerUnderline: { width: 60, height: 4, backgroundColor: COLORS.primary, borderRadius: 2, marginTop: 8 },
  scrollContent: { padding: SIZES.spacingMd, paddingBottom: 60 },

  // Profile Section
  profileSection: {
    alignItems: 'center',
    marginBottom: SIZES.spacingXl,
    marginTop: SIZES.spacingSm,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: SIZES.spacingMd,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: COLORS.white,
    ...SHADOWS.medium
  },
  avatarText: { fontSize: 36, fontWeight: 'bold', color: COLORS.white },
  editAvatarBtn: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: COLORS.primaryDark,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.white,
    ...SHADOWS.small
  },
  profileInfo: { alignItems: 'center' },
  profileName: { fontSize: 24, fontWeight: 'bold', color: COLORS.black, marginBottom: 4 },
  profilePhone: { fontSize: 15, color: COLORS.gray, fontWeight: '500' },

  // Edit Form
  editForm: { width: '90%', backgroundColor: COLORS.white, padding: SIZES.spacingLg, borderRadius: SIZES.radiusLg, ...SHADOWS.medium },
  editInput: { borderBottomWidth: 1, borderBottomColor: COLORS.lightGray, fontSize: 16, marginBottom: SIZES.spacingMd, paddingVertical: 8, color: COLORS.primaryDark },
  editActions: { flexDirection: 'row', marginTop: SIZES.spacingSm, justifyContent: 'space-between' },
  cancelBtn: { flex: 1, marginRight: 10, paddingVertical: 12, alignItems: 'center', borderRadius: SIZES.radiusMd, backgroundColor: COLORS.lightGray },
  cancelBtnText: { color: COLORS.gray, fontWeight: '700' },
  saveBtn: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: SIZES.radiusMd, backgroundColor: COLORS.primary },
  saveBtnText: { color: COLORS.white, fontWeight: '700' },

  // orders,whislist ,recent 
  quickActionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: SIZES.spacingSm,
    marginBottom: SIZES.spacingXl,
  },
  actionBox: {
    backgroundColor: COLORS.white,
    width: (width - 60) / 3,
    paddingVertical: SIZES.spacingLg,
    borderRadius: SIZES.radiusLg,
    borderWidth: 0.5,
    borderColor: COLORS.primary,
    alignItems: 'center',
    ...SHADOWS.light,
  },
  iconWrapper: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SIZES.spacingSm,
  },
  actionLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primaryDark,
    letterSpacing: 0.5,
  },

  // save adress etc 
  settingsCard: { padding: SIZES.spacingMd, marginBottom: SIZES.spacingLg, borderRadius: SIZES.radiusLg },
  settingRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: SIZES.spacingMd, paddingHorizontal: SIZES.spacingSm },
  settingIconBg: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginRight: SIZES.spacingMd },
  settingLabel: { flex: 1, fontSize: 16, color: COLORS.black, fontWeight: '600' },
  settingDivider: { height: 1, backgroundColor: COLORS.lightGray, marginLeft: 60, opacity: 0.5 },

  // Logout css
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    marginHorizontal: SIZES.spacingMd,
    marginBottom: SIZES.spacingXl,
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radiusFull,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    ...SHADOWS.light,
  },
  logoutText: { color: COLORS.primaryDark, fontWeight: '800', fontSize: 16, letterSpacing: 0.5 },
});
