//  Bottom Bar - Messages
//  Live chat & sends photos & shares orders)


import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, Keyboard, Image, Modal,
  ActivityIndicator, ScrollView, Animated
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import {
  initializeChat, subscribeToMessages,
  sendMessage, markMessagesAsRead, subscribeToTypingStatus,
  setUserTyping, sendImageMessage, buildOrderInfo
} from '../../firebase/chatService';
import { getUserOrders } from '../../firebase/orderService';
import COLORS from '../../constants/colors';
import { SIZES, SHADOWS } from '../../constants/theme';
import GlassCard from '../../components/GlassCard';
import { ACTIVE_STATUSES, formatStatus } from '../../constants/orderConstants';
import { prepareImage } from '../../utils/image';
import { showAlert } from '../../utils/dialog';
import { toNumber } from '../../utils/pricing';
import { orderLabel } from '../../utils/orderNumber';
import PushPermissionCard from '../../components/PushPermissionCard';
import { needsLogin } from '../../components/LoginPrompt';


function MessageScreen() {

  const navigation = useNavigation();
  const route = useRoute();
  const { productInfo, orderInfo } = route.params || {};
  const { currentUser, userData } = useAuth() || { currentUser: { uid: 'guest' }, userData: { name: 'Guest' } };

  // Chat messages and typing states
  const [chatId, setChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [adminTyping, setAdminTyping] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  // Modals & Attachments
  const [attachMenuVisible, setAttachMenuVisible] = useState(false);
  const [orderModalVisible, setOrderModalVisible] = useState(false);
  const [recentOrders, setRecentOrders] = useState([]);
  const [imageViewerVisible, setImageViewerVisible] = useState(false);
  const [viewingImageUrl, setViewingImageUrl] = useState(null);

  // Banner
  const [showBanner, setShowBanner] = useState(!!productInfo);
  const flatListRef = useRef(null);
  // creates a place to store the typing timer.
  const typingTimeoutRef = useRef(null);
  // creates an animation value for the typing dots.
  const typingDotsAnim = useRef(new Animated.Value(0)).current;

  const uid = currentUser?.uid && currentUser.uid !== 'guest' ? currentUser.uid : null;
  const userName = userData?.name || 'Guest';
  const introSentRef = useRef(false);

  // Open the chat of the signed-in customer and listen for messages
  useEffect(() => {
    if (!uid) return;
    let active = true;
    let openedChatId = null;
    const stops = [];

    const setupChat = async () => {
      try {
        const id = await initializeChat(uid, userName);
        if (!active) return; // the screen was closed meanwhile
        openedChatId = id;
        setChatId(id);
        stops.push(subscribeToMessages(id, (fetchedMessages) => {
          setMessages(fetchedMessages);
          markMessagesAsRead(id, uid);
        }));
        stops.push(subscribeToTypingStatus(id, setAdminTyping));

        // Send the product question or order card once
        if (introSentRef.current || (!productInfo && !orderInfo)) return;
        introSentRef.current = true;
        if (productInfo) {
          const price = toNumber(productInfo.price);
          const priceText = price > 0 ? `PKR ${price.toLocaleString()}` : 'price on request';
          await sendMessage(id, uid, userName, `Hi! I'm interested in ${productInfo.name} (${priceText}). Can you help me?`);
        } else {
          await sendMessage(id, uid, userName, '', null, orderInfo);
        }
      } catch (error) {
        console.error('Chat setup error', error);
        if (active) showAlert('Message not sent', 'Please check your connection and try again.');
      }
    };
    setupChat();

    return () => {
      active = false;
      stops.forEach(stop => stop());
      if (openedChatId) setUserTyping(openedChatId, false);
    };
  }, [uid]);

  // Typing dots animation and keyboard scrolling
  useEffect(() => {
    const typingLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(typingDotsAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(typingDotsAnim, { toValue: 0, duration: 500, useNativeDriver: true })
      ])
    );
    typingLoop.start();

    // Keyboard listener
    const keyboardDidShowListener = Keyboard.addListener('keyboardDidShow', () => {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    });

    // stops unnecessary listeners and timers 
    // to keep the app clean and prevent unwanted background activity.

    return () => {
      typingLoop.stop();
      keyboardDidShowListener.remove();
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  // Send text or image message
  const isSending = useRef(false);
  const handleSendText = async () => {
    if (!inputText.trim() && !selectedImage) return;
    if (!chatId || isSending.current) return;
    isSending.current = true;
    // user sends a message, this code removes extra spaces, 
    // clears the input box,
    //  closes the attachment menu, and stops the typing indicator.
    const textToSend = inputText.trim();
    setInputText('');
    setAttachMenuVisible(false);
    setUserTyping(chatId, false);
    setIsTyping(false);

    // uploads and sends the selected image to the chat, 
    // then clears the image selection.
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    try {
      if (selectedImage) {
        setIsUploadingImage(true);
        await sendImageMessage(chatId, uid, userName, selectedImage.uri);
        setSelectedImage(null);
      }
      if (textToSend) await sendMessage(chatId, uid, userName, textToSend);
    } catch (e) {
      // Give the customer their text back so that they can try again
      setInputText(current => current || textToSend);
      showAlert('Error', 'Failed to send message.');
    } finally {
      isSending.current = false;
      setIsUploadingImage(false);
    }
  };

  // Update customer typing status in Firestore
  // show while tuping ,2 sec stop -hide 
  const handleTextChange = (text) => {
    setInputText(text);
    if (!isTyping && chatId) {
      setIsTyping(true);
      setUserTyping(chatId, true);
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      if (chatId) setUserTyping(chatId, false);
    }, 2000);
  };

  // Pick photo from camera or gallery
  const handlePickImage = async (useCamera = false) => {
    setAttachMenuVisible(false);

    try {
      if (useCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          showAlert('Permission needed', 'Please allow camera access to take a photo.');
          return;
        }
      }
      // The phone's own gallery needs no permission: the app only gets the chosen picture

      const result = useCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.8 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.8 });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setSelectedImage({ uri: await prepareImage(result.assets[0].uri) });
      }
    } catch (error) {
      showAlert('Photo not added', error?.message || 'An error occurred while picking the image.');
    }
  };

  // Load active orders to share
  const handleOpenOrderPicker = async () => {
    setAttachMenuVisible(false);
    setOrderModalVisible(true);
    if (!uid) return;
    try {
      const orders = await getUserOrders(uid);
      setRecentOrders(orders.filter(o => ACTIVE_STATUSES.includes(o.status || 'placed')));
    } catch (error) {
      setOrderModalVisible(false);
      showAlert('Error', error.message);
    }
  };

  // Send selected order card in chat
  const handleShareOrder = async (order) => {
    setOrderModalVisible(false);
    if (!chatId) return;
    try {
      await sendMessage(chatId, uid, userName, '', null, buildOrderInfo(order));
    } catch (error) {
      showAlert('Error', 'Failed to share the order. Please try again.');
    }
  };

  // shows the message sending time in a simple format, like 9:30 PM.
  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Render individual chat message bubble
  const renderMessage = ({ item, index }) => {
    const isMe = item.senderId === currentUser?.uid;

    // Check if we need date separator
    let showDate = false;
    let dateStr = '';
    if (index === 0) {
      showDate = true;
    } else if (item.timestamp && messages[index - 1]?.timestamp) {
      const currentD = item.timestamp.toDate ? item.timestamp.toDate() : new Date(item.timestamp);
      const prevD = messages[index - 1].timestamp.toDate ? messages[index - 1].timestamp.toDate() : new Date(messages[index - 1].timestamp);
      if (currentD.toDateString() !== prevD.toDateString()) {
        showDate = true;
      }
    }

    if (showDate && item.timestamp) {
      const d = item.timestamp.toDate ? item.timestamp.toDate() : new Date(item.timestamp);
      const today = new Date();
      if (d.toDateString() === today.toDateString()) dateStr = 'Today';
      else dateStr = d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
    }


    return (
      <View>
        {showDate && dateStr ? (
          <View style={styles.dateSeparator}>
            <Text style={styles.dateSeparatorText}>{dateStr}</Text>
          </View>
        ) : null}

        <View style={[styles.messageRow, isMe ? styles.messageRowMe : styles.messageRowOther]}>
          <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleOther]}>
            {!isMe && index > 0 && messages[index - 1]?.senderId === currentUser?.uid && (
              <Text style={styles.adminName}>Alizay Baking</Text>
            )}


            {/* message -text ,display chat  */}
            {item.messageType === 'text' && (
              <Text style={[styles.messageText, isMe ? styles.messageTextMe : styles.messageTextOther]}>
                {item.text}
              </Text>
            )}

            {/* message -image  ,display chat , open full view */}
            {item.messageType === 'image' && (
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Open the photo" onPress={() => { setViewingImageUrl(item.imageUrl); setImageViewerVisible(true); }}>
                <Image source={{ uri: item.imageUrl }} style={styles.messageImage} />
              </TouchableOpacity>
            )}

            {/* Displays order details in the chat, order number, status, 
            delivery date, pickup or delivery type, and payment method. */}
            {item.messageType === 'order' && item.orderInfo && (
              <View style={styles.orderBubble}>
                <Text style={[styles.orderBubbleHeader, isMe && styles.messageTextMe]}>📦 Order Details</Text>
                <Text style={[styles.messageText, isMe ? styles.messageTextMe : styles.messageTextOther, { fontWeight: 'bold', marginBottom: 2 }]}>
                  Order {orderLabel(item.orderInfo)}
                </Text>
                {item.orderInfo.status && (
                  <Text style={[styles.messageText, isMe ? styles.messageTextMe : styles.messageTextOther, { fontSize: 12 }]}>
                    Status: {formatStatus(item.orderInfo.status)}
                  </Text>
                )}
                {item.orderInfo.deliveryDate && (
                  <Text style={[styles.messageText, isMe ? styles.messageTextMe : styles.messageTextOther, { fontSize: 12 }]}>
                    Time: {item.orderInfo.deliveryDate} {item.orderInfo.deliveryTime ? `| ${item.orderInfo.deliveryTime}` : ''}
                  </Text>
                )}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4, marginBottom: 2 }}>
                  {item.orderInfo.fulfillmentType && (
                    <Text style={[styles.messageText, isMe ? styles.messageTextMe : styles.messageTextOther, { fontSize: 11, fontStyle: 'italic' }]}>
                      {item.orderInfo.fulfillmentType === 'pickup' ? '🏪 Pickup' : '🚚 Delivery'}
                    </Text>
                  )}
                  {item.orderInfo.paymentMethod && (
                    <Text style={[styles.messageText, isMe ? styles.messageTextMe : styles.messageTextOther, { fontSize: 11, fontStyle: 'italic' }]}>
                      💵 {item.orderInfo.fulfillmentType === 'pickup' ? 'Cash at Pickup' : 'COD'}
                    </Text>
                  )}
                </View>

                {/* Additional Details */}
                {/* the customer and admin see order details, track orders, 
                view cake requests, and know when messages were sent or read */}
                <View style={{ marginVertical: 4 }}>
                  {item.orderInfo.userName && (
                    <Text style={[styles.messageText, isMe ? styles.messageTextMe : styles.messageTextOther, { fontSize: 11 }]}>
                      👤 {item.orderInfo.userName} {item.orderInfo.userPhone ? `(${item.orderInfo.userPhone})` : ''}
                    </Text>
                  )}
                  {item.orderInfo.fulfillmentType === 'delivery' && item.orderInfo.deliveryAddress && (
                    <Text style={[styles.messageText, isMe ? styles.messageTextMe : styles.messageTextOther, { fontSize: 11, marginTop: 2 }]} numberOfLines={2}>
                      📍 {item.orderInfo.deliveryAddress}{item.orderInfo.deliveryCity ? `, ${item.orderInfo.deliveryCity}` : ''}
                    </Text>
                  )}
                  {item.orderInfo.specialInstructions && (
                    <Text style={[styles.messageText, isMe ? styles.messageTextMe : styles.messageTextOther, { fontSize: 11, marginTop: 2, fontStyle: 'italic' }]} numberOfLines={2}>
                      📝 Note: "{item.orderInfo.specialInstructions}"
                    </Text>
                  )}
                </View>

                <View style={{ marginVertical: 6, backgroundColor: isMe ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.03)', padding: 6, borderRadius: 6 }}>
                  {(item.orderInfo.items || []).map((prod, idx) => {
                    const extra = prod.customization?.size ? `(${prod.customization.size})` : '';
                    return (
                      <Text key={idx} style={[styles.messageText, isMe ? styles.messageTextMe : styles.messageTextOther, { fontSize: 11, marginBottom: 2 }]} numberOfLines={2}>
                        • {prod.quantity}x {prod.productName} {extra}
                      </Text>
                    );
                  })}
                </View>
                <Text style={[styles.messageText, isMe ? styles.messageTextMe : styles.messageTextOther, { fontSize: 13, fontWeight: 'bold' }]}>
                  Total: PKR {Math.round(item.orderInfo.totalAmount || 0).toLocaleString()}
                </Text>
                <TouchableOpacity onPress={() => navigation.navigate('OrderTrackingScreen', { orderId: item.orderInfo.orderId })}>
                  <Text style={[styles.trackLink, isMe && styles.messageTextMe]}>Track Order →</Text>
                </TouchableOpacity>
              </View>
            )}

            {['custom_cake', 'custom_order'].includes(item.messageType) && (
              <View style={styles.orderBubble}>
                <Text style={[styles.orderBubbleHeader, isMe && styles.messageTextMe]}>🍰 Custom Order Request</Text>
                <Text style={[styles.messageText, isMe ? styles.messageTextMe : styles.messageTextOther, { fontSize: 13, fontWeight: '500' }]}>
                  {item.text}
                </Text>
                {item.imageUrl ? (
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel="Open the photo" onPress={() => { setViewingImageUrl(item.imageUrl); setImageViewerVisible(true); }} style={{ marginTop: 8 }}>
                    <Image source={{ uri: item.imageUrl }} style={styles.messageImage} />
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity onPress={() => navigation.navigate('OrderTrackingScreen', { orderId: item.customCakeId, isCustomRequest: true })}>
                  <Text style={[styles.trackLink, isMe && styles.messageTextMe]}>Track Request →</Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.messageFooter}>
              <Text style={[styles.timestamp, isMe ? styles.timestampMe : styles.timestampOther]}>
                {formatTime(item.timestamp)}
              </Text>
              {isMe && (
                <Text style={styles.readReceipt}>{item.isRead ? '✓✓' : '✓'}</Text>
              )}
            </View>
          </View>
        </View>
      </View>
    );
  };

  // UI
  // TEXT
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={28} color={COLORS.black} />
          </TouchableOpacity>
          {/* logo */}
          <Image
            source={require('../../../assets/logo.png')}
            style={styles.headerLogo}
            resizeMode="contain"
          />
        </View>
        {/* TEXT */}
        <View style={styles.headerCenter}>
          <View>
            <Text style={styles.headerName}>Alizay Baking</Text>
            <View style={styles.onlineRow}>
              <View style={styles.onlineDot} />
              <Text style={styles.onlineText}>Online</Text>
            </View>
          </View>
        </View>
      </View>

      {/* customer opens chat from a product page. */}
      {showBanner && productInfo && (
        <GlassCard style={styles.contextBanner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>Inquiring about: {productInfo.name}</Text>
            <Text style={styles.bannerPrice}>{toNumber(productInfo.price) > 0 ? `PKR ${toNumber(productInfo.price).toLocaleString()}` : 'Price on request'}</Text>
          </View>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" onPress={() => setShowBanner(false)}>
            <Text style={styles.bannerClose}>✕</Text>
          </TouchableOpacity>
        </GlassCard>
      )}

      {messages.length > 0 && <PushPermissionCard text="We can send you a message on this phone when the bakery answers." />}

      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior="padding"
      >
        {/* chat mesage scroll,bottom new message  */}
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
          onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}
        />

        {/* 3 animated dots ,admin typing  */}
        {adminTyping && (
          <View style={styles.typingContainer}>
            <View style={[styles.bubble, styles.bubbleOther, styles.typingBubble]}>
              <Animated.Text style={[styles.typingDot, { opacity: typingDotsAnim }]}>●</Animated.Text>
              <Animated.Text style={[styles.typingDot, { opacity: typingDotsAnim }]}>●</Animated.Text>
              <Animated.Text style={[styles.typingDot, { opacity: typingDotsAnim }]}>●</Animated.Text>
            </View>
          </View>
        )}

        {/* Shows the selected photo before sending it. */}
        {selectedImage && (
          <View style={styles.previewContainer}>
            <Image source={{ uri: selectedImage.uri || selectedImage }} style={styles.previewImage} />

            {/* Button to remove the selected photo before sending */}
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Remove the photo"
              style={styles.removePreviewBtn}
              onPress={() => setSelectedImage(null)}
              disabled={isUploadingImage}
            >
              <Text style={styles.removePreviewText}>✕</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* BOTTOM BAR */}

        {/* Bottom chat bar: attach button, message box
        , camera button, and send button */}
        <View style={styles.inputContainer}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Attach"
            style={styles.attachBtn}
            onPress={() => setAttachMenuVisible(!attachMenuVisible)}
          >
            <Text style={styles.attachIcon}>📎</Text>
          </TouchableOpacity>

          {/* Text box where the customer types a message */}
          <TextInput
            style={styles.textInput}
            value={inputText}
            onChangeText={handleTextChange}
            placeholder="Type a message..."
            multiline
            maxLength={500}
          />

          {/* Quick camera button shown when no text or photo is entered */}
          {inputText.length === 0 && !selectedImage ? (
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Take a photo" style={styles.cameraBtn} onPress={() => handlePickImage(true)}>
              <Text style={styles.cameraIcon}>📷</Text>
            </TouchableOpacity>
          ) : null}

          {/* Send button to send the typed message or selected photo */}
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Send"
            style={[styles.sendBtn, (!inputText.trim() && !selectedImage) && styles.sendBtnDisabled]}
            onPress={handleSendText}
            disabled={(!inputText.trim() && !selectedImage) || isUploadingImage}
          >
            <Text style={styles.sendIcon}>➤</Text>
          </TouchableOpacity>
        </View>

        {/* Pop-up attach menu with 
        Camera, Gallery, and Share Order options */}
        {attachMenuVisible && (
          <View style={styles.attachMenu}>

            {/* Option to take a photo using the camera */}
            <TouchableOpacity style={styles.attachMenuItem} onPress={() => handlePickImage(true)}>
              <Text style={styles.attachMenuEmoji}>📷</Text>
              <Text style={styles.attachMenuText}>Camera</Text>
            </TouchableOpacity>
            {/* Option to pick a photo from the phone gallery */}
            <TouchableOpacity style={styles.attachMenuItem} onPress={() => handlePickImage(false)}>
              <Text style={styles.attachMenuEmoji}>🖼️</Text>
              <Text style={styles.attachMenuText}>Gallery</Text>
            </TouchableOpacity>
            {/* Option to open the Share Order popup */}
            <TouchableOpacity style={styles.attachMenuItem} onPress={handleOpenOrderPicker}>
              <Text style={styles.attachMenuEmoji}>📦</Text>
              <Text style={styles.attachMenuText}>Share Order</Text>
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>

      {/* Pop-up window to pick an active order and share it in chat */}
      <Modal visible={orderModalVisible} transparent animationType="slide" onRequestClose={() => setOrderModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Pop-up header with title and close (X) button */}
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Share an Order</Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" onPress={() => setOrderModalVisible(false)}>
                <Text style={styles.closeIconText}>✕</Text>
              </TouchableOpacity>
            </View>
            {/* Horizontal scrollable list of the customer's active orders */}
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingVertical: 10, paddingRight: 20 }}
              data={recentOrders}
              keyExtractor={item => item.id}
              renderItem={({ item }) => {
                // Join product names into one short summary line
                const itemsSummary = (item.products || []).map(p => `${p.quantity}x ${p.productName}`).join(', ');
                // Choose badge color based on order status
                const getStatusColor = (status) => {
                  if (status === 'delivered') return COLORS.primary;
                  if (status === 'cancelled' || status === 'rejected') return COLORS.error;
                  if (status === 'confirmed') return COLORS.primaryDark;
                  return '#B45309';
                };
                return (
                  <View style={[styles.orderListItem, SHADOWS.medium]}>
                    <View style={{ width: '100%' }}>
                      {/* Order ID and status badge */}
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                        <Text style={styles.orderListId}>{orderLabel(item)}</Text>
                        <View style={[styles.miniStatusBadge, { backgroundColor: getStatusColor(item.status) }]}>
                          <Text style={styles.miniStatusText}>{formatStatus(item.status)}</Text>
                        </View>
                      </View>

                      {/* Delivery date and time row */}
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                        <Ionicons name="calendar-outline" size={14} color={COLORS.gray} style={{ marginRight: 6 }} />
                        <Text style={styles.orderListDate} numberOfLines={1}>{item.deliveryDate} {item.deliveryTime ? `• ${item.deliveryTime}` : ''}</Text>
                      </View>

                      {/* Short list of items inside this order */}
                      <View style={styles.orderSummaryBox}>
                        <Ionicons name="bag-handle-outline" size={14} color={COLORS.primaryDark} style={{ marginRight: 6, marginTop: 2 }} />
                        <Text style={{ flex: 1, fontSize: 11, color: COLORS.primaryDark, fontStyle: 'italic', lineHeight: 16 }} numberOfLines={2}>
                          {itemsSummary || 'No items'}
                        </Text>
                      </View>
                    </View>

                    {/* Button to send this order card into chat */}
                    <TouchableOpacity onPress={() => handleShareOrder(item)}>
                      <LinearGradient colors={[COLORS.primary, COLORS.primaryDark]} style={styles.orderShareBtn}>
                        <Ionicons name="paper-plane" size={14} color={COLORS.white} style={{ marginRight: 6 }} />
                        <Text style={styles.orderShareBtnText}>Share Order</Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>
                );
              }}
              ListEmptyComponent={<Text style={styles.emptyText}>No recent orders found.</Text>}
            />
          </View>
        </View>
      </Modal>

      {/* Full-screen photo viewer popup when customer taps a chat image */}
      <Modal visible={imageViewerVisible} transparent={false} animationType="fade">
        <SafeAreaView style={styles.imageViewerContainer}>
          {/* Close (X) button for full-screen photo viewer */}
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" style={styles.closeImageBtn} onPress={() => setImageViewerVisible(false)}>
            <Text style={styles.closeImageText}>✕</Text>
          </TouchableOpacity>
          {/* Zoomable container showing the tapped chat photo */}
          <ScrollView maximumZoomScale={3} minimumZoomScale={1} contentContainerStyle={styles.imageScrollContainer}>
            {viewingImageUrl && (
              <Image source={{ uri: viewingImageUrl }} style={styles.fullScreenImage} resizeMode="contain" />
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Loading popup shown while a photo is being sent */}
      <Modal visible={isUploadingImage} transparent animationType="fade">
        <View style={styles.modalOverlayCenter}>
          <View style={styles.uploadingModalContent}>
            <ActivityIndicator size="large" color={COLORS.primary} style={{ marginBottom: 12 }} />
            <Text style={{ fontSize: 16, fontWeight: 'bold', color: COLORS.black }}>Sending Image...</Text>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

// Chat screen styles
// CSS
const styles = StyleSheet.create({
  // Main screen layout and top header styles
  container: { flex: 1, backgroundColor: COLORS.white },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start',
    paddingHorizontal: SIZES.spacingSm, paddingVertical: SIZES.spacingSm,
    borderBottomWidth: 1, borderBottomColor: COLORS.lightGray,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center' },
  backBtn: { padding: 4, marginRight: 4 },
  headerLogo: {
    width: 36, height: 36, borderRadius: 18,
    marginRight: SIZES.spacingSm, borderWidth: 1, borderColor: COLORS.lightGray
  },
  // Bakery name and green online indicator styles
  headerCenter: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  headerName: { fontSize: 16, fontWeight: 'bold', color: COLORS.black },
  onlineRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  onlineDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.success, marginRight: 4 },
  onlineText: { fontSize: 12, color: COLORS.gray },
  // Top product inquiry banner card style
  contextBanner: {
    flexDirection: 'row', alignItems: 'center', margin: SIZES.spacingMd,
    padding: SIZES.spacingMd, backgroundColor: 'rgba(135, 206, 235, 0.1)',
    borderColor: COLORS.primary, borderWidth: 1
  },
  bannerTitle: { fontSize: 13, color: COLORS.black, fontWeight: '500' },
  bannerPrice: { fontSize: 14, color: COLORS.primaryDark, fontWeight: 'bold', marginTop: 2 },
  bannerClose: { fontSize: 18, color: COLORS.gray, padding: 8 },
  keyboardAvoid: { flex: 1 },
  listContent: { padding: SIZES.spacingMd, paddingBottom: SIZES.spacingXl },
  dateSeparator: { alignSelf: 'center', backgroundColor: COLORS.lightGray, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, marginVertical: SIZES.spacingLg },
  dateSeparatorText: { fontSize: 12, color: COLORS.gray, fontWeight: 'bold' },
  messageRow: { marginBottom: SIZES.spacingMd, flexDirection: 'row' },
  messageRowMe: { justifyContent: 'flex-end' },
  messageRowOther: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '75%', padding: SIZES.spacingMd },
  bubbleMe: { backgroundColor: COLORS.primary, borderTopLeftRadius: 18, borderTopRightRadius: 18, borderBottomLeftRadius: 18, borderBottomRightRadius: 4 },
  bubbleOther: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.lightGray, borderTopLeftRadius: 18, borderTopRightRadius: 18, borderBottomRightRadius: 18, borderBottomLeftRadius: 4 },
  adminName: { fontSize: 11, fontWeight: 'bold', color: COLORS.primaryDark, marginBottom: 4 },
  messageText: { fontSize: 15, lineHeight: 20 },
  messageTextMe: { color: COLORS.white },
  messageTextOther: { color: COLORS.black },
  messageImage: { width: 200, height: 150, borderRadius: 12, marginBottom: 4 },
  orderBubble: { padding: 4 },
  orderBubbleHeader: { fontSize: 14, fontWeight: 'bold', color: COLORS.primaryDark, marginBottom: 4 },
  trackLink: { color: COLORS.primaryDark, fontWeight: 'bold', marginTop: 8, fontSize: 13 },
  messageFooter: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', marginTop: 4 },
  timestamp: { fontSize: 10 },
  timestampMe: { color: COLORS.white },
  timestampOther: { color: COLORS.gray },
  readReceipt: { color: COLORS.white, fontSize: 10, marginLeft: 4 },
  typingContainer: { paddingHorizontal: SIZES.spacingMd, marginBottom: SIZES.spacingMd },
  typingBubble: { paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', width: 60, justifyContent: 'space-between' },
  typingDot: { fontSize: 18, color: COLORS.gray, lineHeight: 18 },
  inputContainer: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: SIZES.spacingMd, paddingVertical: 8, backgroundColor: COLORS.white, borderTopWidth: 1, borderTopColor: COLORS.lightGray },
  attachBtn: { padding: 8, marginRight: 4 },
  attachIcon: { fontSize: 22 },
  textInput: { flex: 1, backgroundColor: COLORS.lightGray, borderRadius: 20, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, maxHeight: 100, fontSize: 15 },
  cameraBtn: { padding: 8, marginLeft: 4 },
  cameraIcon: { fontSize: 22 },
  sendBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', marginLeft: 8 },
  sendBtnDisabled: { backgroundColor: COLORS.lightGray },
  sendIcon: { color: COLORS.white, fontSize: 16, marginLeft: 4 },
  attachMenu: { position: 'absolute', bottom: 70, left: SIZES.spacingMd, backgroundColor: COLORS.white, borderRadius: SIZES.radiusLg, padding: SIZES.spacingSm, ...SHADOWS.light, zIndex: 100 },
  attachMenuItem: { flexDirection: 'row', alignItems: 'center', padding: SIZES.spacingMd },
  attachMenuEmoji: { fontSize: 20, marginRight: SIZES.spacingMd },
  attachMenuText: { fontSize: 15, color: COLORS.black, fontWeight: '500' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: COLORS.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SIZES.spacingLg, maxHeight: '60%' },
  modalHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SIZES.spacingLg },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.black },
  closeIconText: { fontSize: 20, color: COLORS.gray, padding: 4 },
  orderListItem: { width: 240, backgroundColor: COLORS.white, borderRadius: 16, padding: 16, marginRight: 14, borderWidth: 1, borderColor: '#f1f5f9', justifyContent: 'space-between', minHeight: 160 },
  orderListId: { fontSize: 16, fontWeight: '900', color: COLORS.primaryDark },
  miniStatusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  miniStatusText: { color: COLORS.white, fontSize: 10, fontWeight: 'bold' },
  orderListDate: { fontSize: 13, color: COLORS.gray },
  orderSummaryBox: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: 'rgba(255, 149, 0, 0.08)', padding: 10, borderRadius: 12, marginBottom: 16 },
  orderShareBtn: { flexDirection: 'row', paddingVertical: 12, borderRadius: 20, width: '100%', alignItems: 'center', justifyContent: 'center' },
  orderShareBtnText: { color: COLORS.white, fontWeight: 'bold', fontSize: 13 },
  emptyText: { color: COLORS.gray, textAlign: 'center', padding: SIZES.spacingLg },
  imageViewerContainer: { flex: 1, backgroundColor: COLORS.black },
  closeImageBtn: { position: 'absolute', top: 40, right: 20, zIndex: 10, padding: 10 },
  closeImageText: { color: COLORS.white, fontSize: 24, fontWeight: 'bold' },
  imageScrollContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  fullScreenImage: { width: '100%', height: '100%' },
  modalOverlayCenter: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  uploadingModalContent: { backgroundColor: COLORS.white, borderRadius: 16, padding: 30, alignItems: 'center', justifyContent: 'center', width: 200, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 5 },
  previewContainer: { marginHorizontal: SIZES.spacingMd, marginBottom: 8, alignSelf: 'flex-start', position: 'relative' },
  previewImage: { width: 100, height: 100, borderRadius: 12 },
  removePreviewBtn: { position: 'absolute', top: -8, right: -8, backgroundColor: 'rgba(0,0,0,0.6)', width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  removePreviewText: { color: COLORS.white, fontSize: 12, fontWeight: 'bold' },
});

export default needsLogin(MessageScreen, { icon: 'chatbubbles-outline', title: 'Chat with the bakery', text: 'Log in so that we can answer you here.' });
