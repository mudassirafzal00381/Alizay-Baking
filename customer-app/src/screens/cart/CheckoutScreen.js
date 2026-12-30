// Proceed to Checkout button 
// 1. Address/Pickup, 2. Delivery Date & Time,
//  3. Cash on Delivery & Place Order)
// TILL PLACE order

import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext'; // Assuming AuthContext exists
import { placeOrder, checkCartAgainstMenu, getFullSlots, loadCartProducts } from '../../firebase/orderService';
import { addAddress, subscribeToAddresses, updateAddress } from '../../firebase/addressService';
import { PAYMENT_METHODS } from '../../constants/orderConstants';
import COLORS from '../../constants/colors';
import { SIZES, SHADOWS } from '../../constants/theme';
import GlassCard from '../../components/GlassCard';
import Toast from 'react-native-toast-message';
import { advanceFor, getItemTotal, isCake } from '../../utils/pricing';
import { linePerUnit } from '../../utils/units';
import { useShopSettings } from '../../hooks/useShopSettings';
import { normalizePhone, PHONE_ERROR } from '../../utils/validation';
import { useStepBack } from '../../hooks/useStepBack';
import { buildDateOptions, toLocalDateString } from '../../utils/date';
import { areasOf, closedOn, daysAhead, earliestText, feeFor, findArea, hoursNeeded, isCustomLine, isTooSoon, readMapLink, readTime, slotsOf, typedTimeProblem } from '../../utils/delivery';
import { ACCOUNT_WORDS, FACTS } from '../../utils/shopFacts';
import { areaPrice, customWords, hoursText } from '../../utils/shopWords';
import { countStep } from '../../utils/steps';
import AddressExtras, { MAP_PROBLEM } from '../../components/AddressExtras';
import Choices from '../../components/Choices';
import { needsLogin } from '../../components/LoginPrompt';


function CheckoutScreen() {
  // Navigation, cart, and auth hooks
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { cartItems, isLoading: isCartLoading, getCartTotal, updateQuantity, updatePrices } = useCart();

  // Current checkout step (1, 2, or 3) and submit loading state
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Set at once, unlike state, so that a fast second tap cannot order twice
  const isSubmittingRef = useRef(false);

  useStepBack(step, setStep, isSubmitting);

  // An empty cart cannot be checked out, whichever step is open
  useEffect(() => {
    if (!isCartLoading && cartItems.length === 0 && !isSubmittingRef.current) {
      Toast.show({ type: 'info', text1: 'Your cart is empty', text2: 'Add something delicious first!' });
      if (navigation.canGoBack()) navigation.goBack();
      else navigation.navigate('MainTabs', { screen: 'CartTab' });
    }
  }, [cartItems.length, isCartLoading, navigation]);

  // Get logged-in user and cart totals
  const { userData, currentUser } = useAuth() || { userData: {}, currentUser: { uid: 'guest' } };
  const { subtotal, discount } = getCartTotal();

  // Choose Home Delivery or Bakery Pickup
  const [fulfillmentType, setFulfillmentType] = useState('delivery'); // 'delivery' or 'pickup'

  // Delivery fee of the chosen area (or one fee for everywhere), and pickup is always free
  // and total bill
  const shopSettings = useShopSettings();
  const areas = areasOf(shopSettings);
  const [area, setArea] = useState('');
  const areaMissing = fulfillmentType === 'delivery' && areas.length > 0 && !findArea(shopSettings, area);
  const deliveryFee = areaMissing ? 0 : feeFor(shopSettings, subtotal, fulfillmentType, area);
  const total = subtotal + deliveryFee - discount;
  const feeText = areaMissing ? 'Choose your area' : deliveryFee > 0 ? `PKR ${deliveryFee.toLocaleString()}` : 'Free';
  const [menu, setMenu] = useState({});
  const lines = cartItems.map((item) => ({ product: menu[item.productId], custom: Boolean(item.customization?.designImageUrl) }));
  // Some orders need a part in advance. The server decides it again with the same rule.
  const advance = advanceFor(shopSettings, total, lines.some(isCustomLine));
  const renderAdvance = () => advance > 0 && (
    <Text style={[styles.summaryText, { marginTop: 8 }]}>For this order we ask for PKR {advance.toLocaleString()} in advance. {ACCOUNT_WORDS} We start when the money has arrived. The rest is in cash.</Text>
  );

  // Show billing summary card
  //  (Subtotal, Delivery Charges, Discount, Total Bill)
  const renderBillSummary = () => (
    <GlassCard style={[styles.summaryCard, { marginTop: SIZES.spacingMd, marginBottom: SIZES.spacingMd }]}>
      <Text style={styles.summaryTitle}>Billing Summary</Text>
      <View style={styles.summaryDivider} />

      <View style={styles.summaryRow}>
        <Text style={styles.summaryText}>Subtotal</Text>
        <Text style={styles.summaryItemPrice}>PKR {subtotal.toLocaleString()}</Text>
      </View>

      <View style={styles.summaryRow}>
        <Text style={styles.summaryText}>Fulfillment</Text>
        <Text style={styles.summaryItemPrice}>
          {fulfillmentType === 'delivery' ? 'Home Delivery 🚚' : 'Bakery Pickup 🏪'}
        </Text>
      </View>

      <View style={styles.summaryRow}>
        <Text style={styles.summaryText}>Delivery Charges</Text>
        <Text style={deliveryFee > 0 || areaMissing ? styles.summaryItemPrice : { color: COLORS.success, fontWeight: 'bold' }}>
          {feeText}
        </Text>
      </View>

      {discount > 0 && (
        <View style={styles.summaryRow}>
          <Text style={styles.summaryText}>Discount</Text>
          <Text style={{ color: COLORS.success, fontWeight: 'bold' }}>-PKR {discount.toLocaleString()}</Text>
        </View>
      )}

      <View style={styles.summaryTotalRow}>
        <Text style={styles.summaryTotalText}>Total Bill</Text>
        <Text style={styles.summaryTotalText}>PKR {total.toLocaleString()}</Text>
      </View>
      {renderAdvance()}
    </GlassCard>
  );

  // Step 1 states: saved addresses, name, phone, address, city, note, and errors
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);

  const [fullName, setFullName] = useState(userData?.name || '');
  const [phone, setPhone] = useState(userData?.phone || '');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState(FACTS.area);
  const [landmark, setLandmark] = useState('');
  const [mapLink, setMapLink] = useState('');
  const [whatsappUpdates, setWhatsappUpdates] = useState(false); // only when the customer says yes
  const [note, setNote] = useState('');
  const [addressErrors, setAddressErrors] = useState({});

  // Step 2 states: delivery/pickup date and time
  const [selectedDate, setSelectedDate] = useState(null);
  const [customTime, setCustomTime] = useState('');

  // Times to choose from, when the bakery has set some; then no time is typed
  const slots = slotsOf(shopSettings);
  const [slotId, setSlotId] = useState('');
  const slot = slots.find((item) => item.id === slotId);
  const [fullSlots, setFullSlots] = useState([]);
  const [slotsRead, setSlotsRead] = useState(0); // raised to ask again
  useEffect(() => {
    setFullSlots([]);
    if (slots.length === 0 || !selectedDate) return undefined;
    let current = true;
    getFullSlots(selectedDate.fullDate).then((full) => { if (current) setFullSlots(full); });
    return () => { current = false; };
  }, [selectedDate?.fullDate, slots.length, slotsRead]);

  // How long the bakery needs for this cart. Without internet the server says it in the end.
  const cartKey = cartItems.map((item) => item.productId).join();
  useEffect(() => { loadCartProducts(cartItems).then(setMenu).catch(() => {}); }, [cartKey]);
  const hours = hoursNeeded(shopSettings, lines);
  // Days that cannot be chosen stay in the list, with the reason
  const dateOptions = buildDateOptions(daysAhead(shopSettings, lines) + 1)
    .map((date) => ({ ...date, note: closedOn(shopSettings, date.fullDate) ? 'Closed' : isTooSoon(date.fullDate, '23:59', hours) ? 'Too soon' : '' }));
  const earliest = `This order needs ${hoursText(hours)}. The earliest time is ${earliestText(hours)}.`;
  const slotNote = ({ id, from }) => {
    if (!selectedDate) return '';
    if (isTooSoon(selectedDate.fullDate, from, 0.0001)) return 'Over';
    if (isTooSoon(selectedDate.fullDate, from, hours)) return 'Too soon';
    return fullSlots.includes(id) ? 'Full' : '';
  };

  useEffect(() => { countStep('checkout'); }, []);

  // Step 3 states: Cash on Delivery payment and expandable order summary
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
  const [isSummaryExpanded, setIsSummaryExpanded] = useState(false);

  // Saved addresses of this account, live; fill in the newest one the first time
  const uid = currentUser?.uid || null;
  const addressFilledRef = useRef(false);
  useEffect(() => {
    addressFilledRef.current = false;
    setSavedAddresses([]);
    if (!uid) return undefined;
    return subscribeToAddresses(uid, (stored) => {
      setSavedAddresses(stored.slice(0, 5));
      if (stored.length > 0 && !addressFilledRef.current) handleSelectSavedAddress(stored[0]);
      addressFilledRef.current = true; // later changes must not overwrite what the customer types
    }, (e) => console.error('Failed to load addresses', e));
  }, [uid]);

  // Check Step 1 fields (name, mobile number, address, city), save new address, and go to Step 2
  const handleNextStep1 = async () => {
    const errors = {};
    if (!fullName.trim()) errors.fullName = 'Required';

    const cleanPhone = normalizePhone(phone);
    if (!cleanPhone) errors.phone = PHONE_ERROR;

    if (fulfillmentType === 'delivery') {
      if (!address.trim()) errors.address = 'Required';
      if (!city.trim()) errors.city = 'Required';
      if (areaMissing) errors.area = 'Required';
      if (mapLink.trim() && !readMapLink(mapLink)) errors.mapLink = MAP_PROBLEM;
    }

    setAddressErrors(errors);
    if (Object.keys(errors).length > 0) {
      Toast.show(errors.phone
        ? { type: 'error', text1: 'Invalid Phone Number', text2: PHONE_ERROR }
        : errors.mapLink && Object.keys(errors).length === 1 ? { type: 'error', text1: 'Google Maps Link', text2: MAP_PROBLEM }
        : { type: 'error', text1: 'Details Missing', text2: 'Please fill in the highlighted fields.' });
      return;
    }
    setPhone(cleanPhone);

    const pin = readMapLink(mapLink);
    setMapLink(pin);

    // Save this address if it's new
    if (fulfillmentType === 'delivery') {
      const same = savedAddresses.find(item => item.fullName === fullName.trim() && item.phone === cleanPhone
        && item.address === address.trim() && item.city === city.trim());
      if (same) {
        setSelectedAddressId(same.id);
        // Area, landmark and pin are remembered for the next order
        const extras = { area, landmark: landmark.trim(), mapLink: pin };
        if (Object.keys(extras).some((key) => (same[key] || '') !== extras[key])) {
          updateAddress(uid, { ...same, ...extras }).catch(e => console.error('Failed to update address', e));
        }
      } else if (selectedAddressId) {
        // changed for this order only
      } else if (uid) {
        // Not waited for: without internet the order steps must still go on
        addAddress(uid, { fullName, phone: cleanPhone, address, city, area, landmark, mapLink: pin })
          .then(setSelectedAddressId)
          .catch(e => console.error('Failed to save address', e));
      }
    }

    setStep(2);
  };

  // Check that customer picked a date and time and go to Step 3
  const handleNextStep2 = () => {
    if (!selectedDate || dateOptions.some((date) => date.fullDate === selectedDate.fullDate && date.note)) {
      Toast.show({
        type: 'error',
        text1: 'Selection Required',
        text2: fulfillmentType === 'delivery' ? 'Please select a delivery date.' : 'Please select a pickup date.'
      });
      return;
    }
    if (slots.length > 0 ? !slot || slotNote(slot) : !/\d/.test(customTime)) {
      Toast.show({
        type: 'error',
        text1: 'Time Required',
        text2: slots.length > 0 ? 'Please choose one of the free times.' : fulfillmentType === 'delivery' ? 'Please enter a delivery time, e.g. 05:30 PM.' : 'Please enter a pickup time, e.g. 05:30 PM.'
      });
      return;
    }
    const typedProblem = slots.length === 0 ? typedTimeProblem(shopSettings, selectedDate.fullDate, customTime) : '';
    if (typedProblem) {
      Toast.show({ type: 'error', text1: 'Another Time, Please', text2: typedProblem });
      return;
    }
    if (slots.length === 0 && isTooSoon(selectedDate.fullDate, readTime(customTime), hours)) {
      Toast.show({ type: 'error', text1: 'Too Soon', text2: earliest });
      return;
    }

    setStep(3);
  };

  // Send the order to the server, and open Order Confirmation screen
  const handlePlaceOrder = async () => {
    if (!paymentMethod) {
      Toast.show({ type: 'error', text1: 'Payment Required', text2: 'Please select a payment method.' });
      return;
    }
    if (isSubmittingRef.current || cartItems.length === 0) return;

    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      // Stock and prices may have changed since the items were added
      const { unavailable, priceChanges } = await checkCartAgainstMenu(cartItems);
      if (unavailable.length > 0) {
        const names = [...new Set(unavailable.map(item => item.productName))].join(', ');
        throw new Error(`Out of stock: ${names}. Please remove it from your cart.`);
      }
      if (Object.keys(priceChanges).length > 0) {
        updatePrices(priceChanges);
        throw new Error('Some prices have changed. Please check the new total, then place your order again.');
      }

      // Check if delivery is for today (same-day orders wait for admin approval)
      const todayStr = toLocalDateString(new Date());
      if (selectedDate.fullDate < todayStr) {
        throw new Error('The selected date has passed. Please go back and choose another date.');
      }

      // What the customer has chosen. The server adds prices, status, number and source.
      const orderData = {
        userId: uid,
        userName: fullName.trim(),
        userPhone: normalizePhone(phone) || phone,
        deliveryAddress: fulfillmentType === 'delivery' ? address.trim() : 'Bakery Pickup',
        deliveryCity: fulfillmentType === 'delivery' ? city.trim() : 'Bakery Pickup',
        deliveryDate: selectedDate.fullDate,
        deliveryTime: slot ? slot.label : customTime.trim(),
        ...(slot ? { slot: slot.id } : {}),
        ...(fulfillmentType === 'delivery' ? {
          ...(findArea(shopSettings, area) ? { deliveryArea: area } : {}),
          landmark: landmark.trim(),
          mapLink,
        } : {}),
        whatsappUpdates,
        specialInstructions: note,
        products: cartItems,
        paymentMethod: paymentMethod.key,
        totalAmount: total,
        fulfillmentType
      };

      const { orderId, ...saved } = await placeOrder(orderData);

      // Open Order Confirmation screen and clear back history
      navigation.reset({
        index: 0,
        routes: [{ name: 'OrderConfirmationScreen', params: { orderId, orderData: { ...orderData, ...saved } } }],
      });

    } catch (error) {
      Toast.show({ type: 'error', text1: 'Order Failed', text2: error.message });
      // Back to the step where it can be put right
      if (error.details?.reason === 'choose-area') setStep(1);
      if (['choose-slot', 'slot-full', 'too-soon'].includes(error.details?.reason)) {
        setSlotId('');
        setSlotsRead((count) => count + 1);
        setStep(2);
      }
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // Show top 3-step progress bar (1. Address, 2. Date & Time, 3. Payment)
  const renderProgressIndicator = () => (
    <View style={styles.progressContainer}>
      {['Address', 'Date & Time', 'Payment'].map((label, index) => {
        const stepNum = index + 1;
        const isActive = step === stepNum;
        const isDone = step > stepNum;

        let pillStyle = [styles.progressPill];
        let textStyle = [styles.progressText];

        if (isActive) {
          pillStyle.push(styles.progressPillActive);
          textStyle.push(styles.progressTextActive);
        } else if (isDone) {
          pillStyle.push(styles.progressPillDone);
          textStyle.push(styles.progressTextDone);
        } else {
          pillStyle.push(styles.progressPillUpcoming);
          textStyle.push(styles.progressTextUpcoming);
        }

        return (
          <View key={label} style={pillStyle}>
            <Text style={textStyle}>
              {isDone ? '✓ ' : `${stepNum}. `}{label}
            </Text>
          </View>
        );
      })}
    </View>
  );

  // Fill form inputs when customer taps a saved address
  const handleSelectSavedAddress = (addr) => {
    setSelectedAddressId(addr.id);
    setFullName(addr.fullName || '');
    setPhone(addr.phone || '');
    setAddress(addr.address || '');
    setCity(addr.city || '');
    setArea(addr.area || '');
    setLandmark(addr.landmark || '');
    setMapLink(addr.mapLink || '');
    setAddressErrors({});
  };

  // Another address needs another pin and landmark: the old ones would send the rider to the wrong house
  const handleAddressText = (text) => {
    const chosen = savedAddresses.find((item) => item.id === selectedAddressId);
    if (chosen && landmark === (chosen.landmark || '')) setLandmark('');
    if (chosen && mapLink === (chosen.mapLink || '')) setMapLink('');
    setAddress(text);
  };

  // Clear address inputs so customer can type a new address
  const handleUseNewAddress = () => {
    setSelectedAddressId(null);
    setFullName(userData?.name || '');
    setPhone(userData?.phone || '');
    setAddress('');
    setCity(FACTS.area);
    setArea('');
    setLandmark('');
    setMapLink('');
    setAddressErrors({});
  };

  // STEP 1 UI: Choose Home Delivery or Bakery Pickup and enter contact/address details
  const renderStep1 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Fulfillment Method 🚚</Text>

      {/* Choose Home Delivery or Bakery Pickup buttons */}
      <View style={styles.fulfillmentContainer}>
        <TouchableOpacity
          style={[styles.fulfillmentOption, fulfillmentType === 'delivery' && styles.fulfillmentOptionActive]}
          onPress={() => setFulfillmentType('delivery')}
        >
          <Text style={styles.fulfillmentOptionEmoji}>🚚</Text>
          <Text style={[styles.fulfillmentOptionText, fulfillmentType === 'delivery' && styles.fulfillmentOptionTextActive]}>Home Delivery</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.fulfillmentOption, fulfillmentType === 'pickup' && styles.fulfillmentOptionActive]}
          onPress={() => setFulfillmentType('pickup')}
        >
          <Text style={styles.fulfillmentOptionEmoji}>🏪</Text>
          <Text style={[styles.fulfillmentOptionText, fulfillmentType === 'pickup' && styles.fulfillmentOptionTextActive]}>Bakery Pickup</Text>
        </TouchableOpacity>
      </View>

      {/* Show Delivery Address form or Bakery Pickup contact form */}
      {fulfillmentType === 'delivery' ? (
        <>
          <Text style={styles.sectionSubtitle}>Delivery Address 📍</Text>
          {/* Saved addresses horizontal list */}
          {savedAddresses.length > 0 && (
            <View style={styles.savedAddressesContainer}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.savedScroll}>
                {savedAddresses.map(addr => (
                  <TouchableOpacity
                    key={addr.id}
                    style={[styles.savedAddressCard, selectedAddressId === addr.id && styles.savedAddressCardActive]}
                    onPress={() => handleSelectSavedAddress(addr)}
                  >
                    <Text style={[styles.savedName, selectedAddressId === addr.id && styles.savedTextActive]} numberOfLines={1}>{addr.fullName}</Text>
                    <Text style={[styles.savedText, selectedAddressId === addr.id && styles.savedTextActive]} numberOfLines={2}>{addr.address}, {addr.city}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  style={[styles.newAddressCard, !selectedAddressId && styles.newAddressCardActive]}
                  onPress={handleUseNewAddress}
                >
                  <Text style={[styles.newAddressText, !selectedAddressId && styles.savedTextActive]}>+ New Address</Text>
                </TouchableOpacity>
              </ScrollView>
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', marginTop: 4, paddingRight: SIZES.spacingMd }}>
                <Text style={{ fontSize: 12, color: COLORS.gray, fontStyle: 'italic', marginRight: 4 }}>Scroll right for new address</Text>
                <Ionicons name="arrow-forward" size={12} color={COLORS.gray} />
              </View>
            </View>
          )}

          {/* Delivery address input form */}
          <GlassCard style={styles.formCard}>
            <Text style={styles.inputLabel}>Full Name*</Text>
            <TextInput
              style={[styles.input, addressErrors.fullName && styles.inputError]}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Enter full name"
            />

            <Text style={styles.inputLabel}>Phone Number*</Text>
            <TextInput
              style={[styles.input, addressErrors.phone && styles.inputError]}
              value={phone}
              onChangeText={setPhone}
              placeholder="03XX-XXXXXXX"
              keyboardType="phone-pad"
            />

            <Text style={styles.inputLabel}>Delivery Address*</Text>
            <TextInput
              style={[styles.input, styles.textArea, addressErrors.address && styles.inputError]}
              value={address}
              onChangeText={handleAddressText}
              placeholder="Street, Area, Block..."
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />

            <Text style={styles.inputLabel}>City*</Text>
            <TextInput
              style={[styles.input, addressErrors.city && styles.inputError]}
              value={city}
              onChangeText={setCity}
              placeholder={FACTS.area}
            />

            {areas.length > 0 && (
              <>
                <Text style={styles.inputLabel}>Delivery Area*</Text>
                <Choices options={areas.map((item) => ({ value: item.name, label: item.name, note: areaPrice(item) }))} value={area} onChange={setArea} problem={Boolean(addressErrors.area)} />
              </>
            )}
            <AddressExtras
              landmark={landmark} mapLink={mapLink} onLandmark={setLandmark} onMapLink={setMapLink} problem={Boolean(addressErrors.mapLink)}
              labelStyle={styles.inputLabel} inputStyle={styles.input} errorStyle={styles.inputError}
            />

            <Text style={styles.inputLabel}>Special Delivery Note (optional)</Text>
            <TextInput
              style={styles.input}
              value={note}
              onChangeText={setNote}
              placeholder="e.g. Ring bell twice"
            />
          </GlassCard>
        </>
      ) : (
        <>
          {/* Bakery pickup contact form */}
          <Text style={styles.sectionSubtitle}>Contact Information 📞</Text>
          <GlassCard style={styles.formCard}>
            <Text style={styles.inputLabel}>Full Name*</Text>
            <TextInput
              style={[styles.input, addressErrors.fullName && styles.inputError]}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Enter full name"
            />

            <Text style={styles.inputLabel}>Phone Number*</Text>
            <TextInput
              style={[styles.input, addressErrors.phone && styles.inputError]}
              value={phone}
              onChangeText={setPhone}
              placeholder="03XX-XXXXXXX"
              keyboardType="phone-pad"
            />

            <Text style={styles.inputLabel}>Special Instructions (optional)</Text>
            <TextInput
              style={styles.input}
              value={note}
              onChangeText={setNote}
              placeholder="e.g. Arriving at 5 PM"
            />
          </GlassCard>
        </>
      )}

      <TouchableOpacity
        accessibilityRole="checkbox" accessibilityState={{ checked: whatsappUpdates }}
        style={{ flexDirection: 'row', alignItems: 'center', marginTop: SIZES.spacingMd, paddingVertical: 8 }}
        onPress={() => setWhatsappUpdates(!whatsappUpdates)}
      >
        <Ionicons name={whatsappUpdates ? 'checkbox' : 'square-outline'} size={24} color={COLORS.primary} />
        <Text style={[styles.summaryText, { flex: 1, marginLeft: 10 }]}>Write to me on WhatsApp about this order (no adverts)</Text>
      </TouchableOpacity>

      {/* Billing summary card and Continue to Step 2 button */}
      {renderBillSummary()}

      <TouchableOpacity style={styles.continueBtn} onPress={handleNextStep1}>
        <Text style={styles.continueBtnText}>Continue</Text>
      </TouchableOpacity>
    </View>
  );

  // STEP 2 UI: Pick delivery/pickup date and type preferred time
  const renderStep2 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>
        {fulfillmentType === 'delivery' ? 'When should we deliver?' : 'When will you pick up?'}
      </Text>

      {/* Date selector pills (how many: Settings of the bakery) */}
      <Text style={styles.sectionSubtitle}>Select Date</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.datesScroll}>
        {dateOptions.map(date => {
          const isSelected = selectedDate?.id === date.id;
          return (
            <TouchableOpacity
              key={date.id}
              style={[styles.datePill, isSelected && styles.datePillSelected, date.note && { opacity: 0.45 }]}
              disabled={Boolean(date.note)}
              accessibilityState={{ selected: isSelected, disabled: Boolean(date.note) }}
              onPress={() => setSelectedDate(date)}
            >
              <Text style={[styles.dateText, isSelected && styles.dateTextSelected]}>{date.label}{date.note ? `\n${date.note}` : ''}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Time input box */}
      <Text style={[styles.sectionSubtitle, { marginTop: 10, color: COLORS.primaryDark, textTransform: 'uppercase' }]}>{`${slots.length > 0 ? 'CHOOSE' : 'ENTER'} ${fulfillmentType === 'delivery' ? 'DELIVERY' : 'PICKUP'} TIME`}</Text>
      {slots.length > 0 ? (selectedDate
        ? <Choices options={slots.map((item) => ({ value: item.id, label: item.label, note: slotNote(item), disabled: Boolean(slotNote(item)) }))} value={slotId} onChange={setSlotId} />
        : <Text style={[styles.summaryText, { marginBottom: 16 }]}>Please choose a date first.</Text>
      ) : <TextInput
        style={[styles.input, { borderColor: COLORS.primary, borderWidth: 2 }]}
        placeholder="e.g. 05:30 PM"
        value={customTime}
        onChangeText={setCustomTime}
      />}

      {/* Advance notice info box */}
      <View style={styles.infoCard}>
        <Text style={styles.infoText}>
          {hours > 0 ? `⏰ ${earliest}`
            : `⏰ Please tell us your preferred ${fulfillmentType === 'delivery' ? 'delivery' : 'pickup'} time. ${customWords(shopSettings)}`}
        </Text>
      </View>

      {renderBillSummary()}

      {/* Back to Step 1 & Continue to Step 3 buttons */}
      <View style={styles.rowButtons}>
        <TouchableOpacity style={styles.backBtn} onPress={() => setStep(1)}>
          <Ionicons name="arrow-back" size={20} color={COLORS.black} style={{ marginRight: 4 }} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.continueBtnHalf} onPress={handleNextStep2}>
          <Text style={styles.continueBtnText}>Continue</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // STEP 3 UI: Show Cash on Delivery payment, Order Summary, and Place Order button
  const renderStep3 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>How would you like to pay?</Text>

      {/* Cash on Delivery payment option card */}
      {PAYMENT_METHODS.map(method => {
        const isSelected = paymentMethod?.key === method.key;
        return (
          <TouchableOpacity
            key={method.key}
            activeOpacity={0.8}
            onPress={() => setPaymentMethod(method)}
          >
            <GlassCard style={[styles.paymentCard, isSelected && styles.paymentCardSelected]}>
              <Text style={styles.paymentIcon}>{method.icon}</Text>
              <View style={styles.paymentInfo}>
                <Text style={styles.paymentLabel}>{fulfillmentType === 'pickup' ? method.pickupLabel : method.label}</Text>
                <Text style={styles.paymentDesc}>{method.description}</Text>
              </View>
              <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]} />
            </GlassCard>
          </TouchableOpacity>
        );
      })}

      {/* Expandable Order Summary card with item list and remove button */}
      <GlassCard style={styles.summaryCard}>
        <TouchableOpacity
          style={styles.summaryHeader}
          onPress={() => setIsSummaryExpanded(!isSummaryExpanded)}
        >
          <Text style={styles.summaryTitle}>Order Summary</Text>
          <Text style={styles.summaryToggle}>{isSummaryExpanded ? 'Hide' : 'View'}</Text>
        </TouchableOpacity>

        {isSummaryExpanded && (
          <View style={styles.summaryDetails}>
            {cartItems.map(item => {
              // Calculate each item's price with weight and discount
              const rowTotal = getItemTotal(item);
              const isCakeItem = item.isCake !== undefined ? item.isCake : isCake(item.productName);

              return (
                <View key={item.cartItemId} style={[styles.summaryItemRow, { alignItems: 'center' }]}>
                  <Text style={[styles.summaryItemName, { flex: 1 }]} numberOfLines={3}>
                    {item.quantity}x {item.productName}
                    {isCakeItem ? ` (${item.customization?.size || '1lb'}, PKR ${item.productPrice?.toLocaleString()} per lb)` : linePerUnit(item) ? ` (PKR ${item.productPrice?.toLocaleString()} ${linePerUnit(item)})` : ''}
                  </Text>
                  <Text style={[styles.summaryItemPrice, { marginRight: 10 }]}>
                    PKR {rowTotal.toLocaleString()}
                  </Text>
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Remove ${item.productName || 'item'}`} onPress={() => updateQuantity(item.cartItemId, 0)} activeOpacity={0.7}>
                    <Ionicons name="close-circle" size={22} color={COLORS.error} />
                  </TouchableOpacity>
                </View>
              );
            })}
            <View style={styles.summaryDivider} />
            <View style={styles.summaryRow}><Text style={styles.summaryText}>Subtotal</Text><Text style={styles.summaryText}>PKR {subtotal.toLocaleString()}</Text></View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryText}>{fulfillmentType === 'delivery' ? 'Delivery Fee' : 'Fulfillment'}</Text>
              <Text style={styles.summaryText}>
                {deliveryFee > 0 ? `PKR ${deliveryFee.toLocaleString()}` : fulfillmentType === 'pickup' ? 'Pickup (Free)' : 'Free'}
              </Text>
            </View>
            {discount > 0 && <View style={styles.summaryRow}><Text style={styles.summaryText}>Discount</Text><Text style={styles.summaryText}>-PKR {discount.toLocaleString()}</Text></View>}
            <View style={styles.summaryTotalRow}><Text style={styles.summaryTotalText}>Total</Text><Text style={styles.summaryTotalText}>PKR {total.toLocaleString()}</Text></View>
          </View>
        )}
      </GlassCard>

      {renderAdvance()}

      {/* Back to Step 2 & Place Order buttons */}
      <View style={styles.rowButtons}>
        <TouchableOpacity style={styles.backBtn} onPress={() => setStep(2)}>
          <Ionicons name="arrow-back" size={20} color={COLORS.black} style={{ marginRight: 4 }} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.placeOrderBtn, isSubmitting && styles.placeOrderBtnDisabled]}
          onPress={handlePlaceOrder}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.continueBtnText}>Place Order ✓</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );

  // Main Checkout screen layout:
  //  Top Back button, Progress Bar, and Active Step

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Top Back to Cart header */}

      <View style={styles.header}>
        {/* BACK */}
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBack}>
          <Ionicons name="arrow-back" size={24} color={COLORS.primaryDark} style={{ marginRight: 6 }} />
          <Text style={styles.headerBackText}>Back to Cart</Text>
        </TouchableOpacity>
      </View>

      {/* 3-Step progress indicator bar */}
      {renderProgressIndicator()}

      {/* Show active checkout step screen; the keyboard must not cover the field */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        // Shows the correct step of the form.
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        keyboardShouldPersistTaps="handled"
      >
        {step === 1 && renderStep1()}
        {step === 2 && renderStep2()}
        {step === 3 && renderStep3()}
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// CSS
// Checkout screen styles
const styles = StyleSheet.create({
  // Layout & Header
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  header: {
    paddingHorizontal: SIZES.spacingMd,
    paddingVertical: SIZES.spacingSm,
  },
  headerBack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerBackText: {
    color: COLORS.primaryDark,
    fontSize: 16,
    fontWeight: '500',
  },
  // Step Progress Bar
  progressContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 8,
    justifyContent: 'center',
    paddingHorizontal: SIZES.spacingMd,
    paddingBottom: SIZES.spacingMd,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
  },
  progressPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginHorizontal: 4,
  },
  progressPillActive: {
    backgroundColor: COLORS.primary,
  },
  progressPillDone: {
    backgroundColor: 'rgba(135, 206, 235, 0.2)',
  },
  progressPillUpcoming: {
    borderWidth: 1,
    borderColor: COLORS.lightGray,
  },
  progressText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  progressTextActive: {
    color: COLORS.white,
  },
  progressTextDone: {
    color: COLORS.primaryDark,
  },
  progressTextUpcoming: {
    color: COLORS.gray,
  },
  scrollContent: {
    padding: SIZES.spacingLg,
  },
  stepContainer: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.black,
    marginBottom: SIZES.spacingLg,
  },
  // Form Inputs & Buttons
  formCard: {
    padding: SIZES.spacingLg,
    marginBottom: SIZES.spacingXl,
  },
  inputLabel: {
    fontSize: 13,
    color: COLORS.gray,
    marginBottom: 6,
    fontWeight: '500',
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.lightGray,
    borderRadius: SIZES.radiusMd,
    padding: SIZES.spacingMd,
    marginBottom: SIZES.spacingMd,
    backgroundColor: COLORS.white,
    fontSize: 15,
  },
  inputError: {
    borderColor: COLORS.error,
  },
  textArea: {
    height: 80,
  },
  continueBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: SIZES.radiusLg,
    alignItems: 'center',
    ...SHADOWS.light,
  },
  continueBtnHalf: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: SIZES.radiusLg,
    alignItems: 'center',
    ...SHADOWS.light,
  },
  continueBtnText: {
    color: COLORS.white,
    fontWeight: 'bold',
    fontSize: 16,
  },
  rowButtons: {
    flexDirection: 'row',
    marginTop: SIZES.spacingLg,
  },
  backBtn: {
    flex: 0.5,
    flexDirection: 'row',
    backgroundColor: COLORS.lightGray,
    paddingVertical: 16,
    borderRadius: SIZES.radiusLg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SIZES.spacingMd,
  },
  backBtnText: {
    color: COLORS.black,
    fontWeight: 'bold',
    fontSize: 16,
  },
  sectionSubtitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.black,
    marginBottom: SIZES.spacingMd,
    marginTop: SIZES.spacingSm,
  },
  // Date & Time Selector
  datesScroll: {
    marginBottom: SIZES.spacingLg,
  },
  datePill: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: SIZES.radiusMd,
    backgroundColor: COLORS.lightGray,
    marginRight: SIZES.spacingSm,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  datePillSelected: {
    backgroundColor: COLORS.primary,
  },
  dateText: {
    textAlign: 'center',
    fontSize: 14,
    color: COLORS.black,
    lineHeight: 20,
  },
  dateTextSelected: {
    color: COLORS.white,
    fontWeight: 'bold',
  },
  timeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: SIZES.spacingLg,
  },
  timePill: {
    width: '48%',
    backgroundColor: COLORS.lightGray,
    paddingVertical: 12,
    borderRadius: SIZES.radiusMd,
    alignItems: 'center',
    marginBottom: SIZES.spacingSm,
  },
  timePillSelected: {
    backgroundColor: COLORS.primary,
  },
  timeText: {
    fontSize: 13,
    color: COLORS.black,
  },
  timeTextSelected: {
    color: COLORS.white,
    fontWeight: 'bold',
  },
  infoCard: {
    backgroundColor: 'rgba(135, 206, 235, 0.1)',
    padding: SIZES.spacingMd,
    borderRadius: SIZES.radiusMd,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  infoText: {
    color: COLORS.primaryDark,
    fontSize: 13,
    lineHeight: 18,
  },
  // Payment & Order Summary Cards
  paymentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SIZES.spacingMd,
    marginBottom: SIZES.spacingMd,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  paymentCardSelected: {
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(135, 206, 235, 0.05)',
  },
  paymentIcon: {
    fontSize: 30,
    marginRight: SIZES.spacingMd,
  },
  paymentInfo: {
    flex: 1,
  },
  paymentLabel: {
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.black,
  },
  paymentDesc: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 2,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.lightGray,
  },
  radioCircleSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },
  accountDetailsCard: {
    padding: SIZES.spacingMd,
    borderColor: COLORS.primary,
    borderWidth: 1,
    backgroundColor: 'rgba(135, 206, 235, 0.05)',
    marginBottom: SIZES.spacingLg,
  },
  accountTitle: {
    fontSize: 13,
    color: COLORS.gray,
  },
  accountName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.black,
    marginTop: 4,
  },
  accountNumber: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
    marginVertical: 4,
  },
  accountInstruction: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 8,
  },
  summaryCard: {
    padding: SIZES.spacingMd,
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.black,
  },
  summaryToggle: {
    color: COLORS.primaryDark,
    fontSize: 14,
    fontWeight: 'bold',
  },
  summaryDetails: {
    marginTop: SIZES.spacingMd,
  },
  summaryItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryItemName: {
    flex: 1,
    fontSize: 13,
    color: COLORS.gray,
  },
  summaryItemPrice: {
    fontSize: 13,
    color: COLORS.black,
    fontWeight: '500',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: COLORS.lightGray,
    marginVertical: SIZES.spacingSm,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  summaryText: {
    fontSize: 14,
    color: COLORS.gray,
  },
  summaryTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: SIZES.spacingSm,
    paddingTop: SIZES.spacingSm,
    borderTopWidth: 1,
    borderTopColor: COLORS.lightGray,
  },
  summaryTotalText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
  },
  placeOrderBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: SIZES.radiusLg,
    alignItems: 'center',
    ...SHADOWS.light,
  },
  placeOrderBtnDisabled: {
    backgroundColor: COLORS.gray,
  },
  // Saved Address & Fulfillment Cards
  savedAddressesContainer: {
    marginBottom: SIZES.spacingMd,
  },
  savedScroll: {
    paddingBottom: SIZES.spacingSm,
  },
  savedAddressCard: {
    width: 160,
    padding: SIZES.spacingMd,
    backgroundColor: COLORS.lightGray,
    borderRadius: SIZES.radiusMd,
    marginRight: SIZES.spacingSm,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  savedAddressCardActive: {
    backgroundColor: COLORS.primary,
  },
  savedName: {
    fontWeight: 'bold',
    fontSize: 14,
    color: COLORS.black,
    marginBottom: 4,
  },
  savedText: {
    fontSize: 12,
    color: COLORS.gray,
  },
  savedTextActive: {
    color: COLORS.white,
  },
  newAddressCard: {
    width: 120,
    padding: SIZES.spacingMd,
    backgroundColor: 'rgba(135, 206, 235, 0.1)',
    borderRadius: SIZES.radiusMd,
    marginRight: SIZES.spacingSm,
    borderWidth: 1,
    borderColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  newAddressCardActive: {
    backgroundColor: COLORS.primary,
  },
  newAddressText: {
    color: COLORS.primaryDark,
    fontWeight: 'bold',
    fontSize: 13,
  },
  fulfillmentContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SIZES.spacingLg,
    gap: SIZES.spacingSm,
  },
  fulfillmentOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderWidth: 1.5,
    borderColor: COLORS.lightGray,
    borderRadius: SIZES.radiusMd,
    backgroundColor: COLORS.white,
    gap: 8,
  },
  fulfillmentOptionActive: {
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(135, 206, 235, 0.08)',
  },
  fulfillmentOptionEmoji: {
    fontSize: 18,
  },
  fulfillmentOptionText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.gray,
  },
  fulfillmentOptionTextActive: {
    color: COLORS.primaryDark,
  }
});

export default needsLogin(CheckoutScreen, { icon: 'bag-check-outline', title: 'Almost there', text: 'Log in to place your order and to follow it. Your cart stays as it is.' });
