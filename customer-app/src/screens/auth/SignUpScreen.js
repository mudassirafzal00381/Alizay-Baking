// sign up -first time create account 
import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { COLORS } from '../../constants/colors';
import GlassCard from '../../components/GlassCard';
import { normalizePhone, PHONE_ERROR } from '../../utils/validation';
import { registerUser, normalizeEmail, isValidEmail } from '../../firebase/authService';

// Main SignUpScreen component
const SignUpScreen = ({ navigation }) => {
  // Sign up form input states
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Error states for inline validation
  const [errors, setErrors] = useState({});

  // Validate registration form inputs
  const validate = () => {
    let newErrors = {};
    const trimmedName = name.trim();
    const trimmedEmail = normalizeEmail(email);

    if (!trimmedName || trimmedName.length < 3 || !/^[\p{L}\p{M}\s.'-]+$/u.test(trimmedName)) {
      newErrors.name = 'Enter a valid name (at least 3 letters)';
    }
    if (!trimmedEmail || !isValidEmail(trimmedEmail)) {
      newErrors.email = 'Enter a valid email address';
    }
    if (!normalizePhone(phone)) {
      newErrors.phone = PHONE_ERROR;
    }
    if (!password || password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }
    if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    // Saves the errors to show them on the screen.
    setErrors(newErrors);
    // Checks if there are no errors.
    return Object.keys(newErrors).length === 0;
  };

  // Create new customer account and go to Login screen
  const handleSignUp = async () => {
    if (loading || !validate()) return;

    const cleanEmail = normalizeEmail(email);
    setLoading(true);
    try {
      await registerUser(cleanEmail, password, name.trim(), normalizePhone(phone));
      Toast.show({
        type: 'success',
        text1: 'Account Created!',
        text2: 'Please login with your email and password.'
      });
      navigation.popTo('Login', { registeredEmail: cleanEmail });
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Registration Failed',
        text2: error.message
      });
    } finally {
      setLoading(false);
    }
  };

  // Creates a reusable function for input fields.
  const renderInput = (label, value, onChange, placeholder, options = {}) => (
    //  Creates input boxes and handles typing, icons, errors, and password visibility.
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrapper, errors[options.field] && styles.inputError]}>
        {options.icon && <Ionicons name={options.icon} size={20} color={COLORS.gray} style={styles.inputIcon} />}
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          value={value}
          onChangeText={(text) => {
            onChange(text);
            if (errors[options.field]) {
              setErrors({ ...errors, [options.field]: null });
            }
          }}
          {...options.props}
        />
        {options.togglePassword && (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide password' : 'Show password'} onPress={() => setShowPassword(!showPassword)}>
            <Ionicons
              name={showPassword ? "eye-off-outline" : "eye-outline"}
              size={20}
              color={COLORS.gray}
            />
          </TouchableOpacity>
        )}
      </View>
      {errors[options.field] && <Text style={styles.errorText}>{errors[options.field]}</Text>}
    </View>
  );

  // UI
  // TEXT
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Top header with back button */}
        <View style={styles.header}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back"
            style={styles.backBtn}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={COLORS.black} />
          </TouchableOpacity>
          {/* TEXT */}
          <Text style={styles.headerTitle}>Create Account</Text>
        </View>

        {/* Registration form card */}
        <View style={styles.formContainer}>
          <GlassCard style={styles.card}>
            {renderInput('Full Name', name, setName, 'John Doe', { field: 'name', icon: 'person-outline' })}
            {renderInput('Email Address', email, (text) => setEmail(text.replace(/[\s\u200B-\u200D\uFEFF]+/g, '')), 'john@example.com', { field: 'email', icon: 'mail-outline', props: { keyboardType: 'email-address', autoCapitalize: 'none', autoCorrect: false } })}
            {renderInput('Phone Number', phone, setPhone, '03xx-xxxxxxx', { field: 'phone', icon: 'call-outline', props: { keyboardType: 'phone-pad' } })}
            {renderInput('Password', password, setPassword, '••••••••', { field: 'password', icon: 'lock-closed-outline', togglePassword: true, props: { secureTextEntry: !showPassword } })}
            {renderInput('Confirm Password', confirmPassword, setConfirmPassword, '••••••••', { field: 'confirmPassword', icon: 'lock-closed-outline', props: { secureTextEntry: !showPassword } })}

            {/* Create account submit button */}
            <TouchableOpacity
              style={styles.signUpBtn}
              onPress={handleSignUp}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.signUpBtnText}>Create Account</Text>
              )}
            </TouchableOpacity>

            {/* What the customer agrees to, before the account is made */}
            <Text style={styles.agreeText}>
              By creating an account you accept our{' '}
              <Text accessibilityRole="link" style={styles.agreeLink} onPress={() => navigation.navigate('TermsScreen')}>Terms</Text>
              {' '}and our{' '}
              <Text accessibilityRole="link" style={styles.agreeLink} onPress={() => navigation.navigate('PrivacyScreen')}>Privacy Policy</Text>.
            </Text>

            {/* Login screen link */}
            <View style={styles.footer}>
              <Text style={styles.footerText}>Already have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                <Text style={styles.loginText}>Login</Text>
              </TouchableOpacity>
            </View>
          </GlassCard>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

// Sign up screen UI styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.lightGray,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.black,
  },
  formContainer: {
    paddingHorizontal: 20,
  },
  card: {
    padding: 20,
  },
  inputGroup: {
    marginBottom: 15,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.black,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.lightGray,
    borderRadius: 12,
    paddingHorizontal: 15,
    height: 52,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  inputError: {
    borderColor: COLORS.error,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.black,
  },
  errorText: {
    color: COLORS.error,
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
  signUpBtn: {
    backgroundColor: COLORS.primary,
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 20,
  },
  signUpBtnText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: 'bold',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  agreeText: {
    color: COLORS.gray,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 16,
  },
  agreeLink: {
    color: COLORS.primaryDark,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  footerText: {
    color: COLORS.gray,
    fontSize: 14,
  },
  loginText: {
    color: COLORS.primaryDark,
    fontWeight: 'bold',
    fontSize: 14,
  },
});

export default SignUpScreen;
