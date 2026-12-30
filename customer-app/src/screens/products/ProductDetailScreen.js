// taps  cake or product card 
// back , share , feature
//  big photo , DETAILS , quantity , total 
// you might also like 
// CHAT ,Add to Cart, and Buy Now buttons)

import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text, ScrollView, TouchableOpacity, TextInput, Dimensions, Share, Image, ActivityIndicator, KeyboardAvoidingView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { COLORS } from '../../constants/colors';
import { SIZES, SHADOWS } from '../../constants/theme';
import GlassCard from '../../components/GlassCard';
import { useCart } from '../../context/CartContext';
import { useRecentlyViewed } from '../../hooks/useRecentlyViewed';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import ReviewCard from '../../components/ReviewCard';
import { ratingOf, useReviews } from '../../utils/reviews';
import ProductCard from '../../components/ProductCard';
import { getAllProducts } from '../../firebase/productService';
import { useFavorites } from '../../context/FavoritesContext';
import { toNumber, getDiscount } from '../../utils/pricing';
import { photoSource } from '../../utils/productPhoto';
import { perUnit, soldByWeight } from '../../utils/units';
import { isInStock } from '../../utils/stock';
import { prepareImage } from '../../utils/image';
import { showAlert } from '../../utils/dialog';
import { SITE_URL, findBySlug, productPath, withSlugs } from '../../utils/links';
import { ALLERGY_HINT, foodFacts } from '../../utils/shopWords';
import { useShopSettings } from '../../hooks/useShopSettings';
import { countStep } from '../../utils/steps';
import WhatsAppButton from '../../components/WhatsAppButton';
import EmptyState from '../../components/EmptyState';


const { width: SCREEN_WIDTH } = Dimensions.get('window');

// A link to another product, opened while this page is open, starts with a clean form
export default function ProductDetailScreen() {
  const { product, productId, editCartItem } = useRoute().params || {};
  return <ProductDetail key={editCartItem?.cartItemId || product?.id || productId || 'none'} />;
}

function ProductDetail() {
  // w Get navigation tools, passed product/edit data, cart actions, recent history, and favorites
  const route = useRoute();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { product: initialProduct, productId, editCartItem } = route.params || {};
  const idToLoad = editCartItem?.productId || productId; // `productId` comes from a shared link
  const { addToCart, updateCartItem } = useCart();
  const { addToRecentlyViewed } = useRecentlyViewed();
  const { isFavorited, toggleFavorite } = useFavorites();

  // w tates for product details, loading, cake weight/message/notes/photo, description toggle, and quantity
  const shopSettings = useShopSettings();
  const [product, setProduct] = useState(initialProduct);
  const [loadingProduct, setLoadingProduct] = useState(!initialProduct);
  const [enteredWeight, setEnteredWeight] = useState('1');
  const [cakeMessage, setCakeMessage] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [designImage, setDesignImage] = useState(null);
  const [showFullDesc, setShowFullDesc] = useState(false);
  const [quantity, setQuantity] = useState(1);

  //w  States for approved customer reviews and related items in the same category
  const [productReviews, setProductReviews] = useState([]);
  const { shown: shownReviews, report: reportReview } = useReviews(productReviews);
  const stars = ratingOf(shownReviews);
  const [relatedProducts, setRelatedProducts] = useState([]);

  //  o Fetches product details from Firebase when editing a cart item or opening a link.
  useEffect(() => {
    const fetchProduct = async () => {
      if (!product && !idToLoad) {
        setLoadingProduct(false);
      } else if (!product) {
        try {
          let id = idToLoad;
          if (id.startsWith('name:')) { // a link from the website, without the id
            const all = (await getDocs(collection(db, 'products'))).docs.map((item) => ({ ...item.data(), id: item.id }));
            id = findBySlug(withSlugs(all), id.slice(5)).product?.id;
            if (!id) return;
          }
          const docRef = doc(db, 'products', id);
          const docSnap = await getDoc(docRef);
          // Custom cakes are asked for in the cake builder, like everywhere in the app
          if (productId && docSnap.data()?.category?.toLowerCase() === 'custom cakes') {
            navigation.replace('CustomCakeBuilder');
          } else if (docSnap.exists()) {
            setProduct({ id: docSnap.id, ...docSnap.data() });
          }
        } catch (e) {
          console.error(e);
        } finally {
          setLoadingProduct(false);
        }
      }
    };
    fetchProduct();
  }, [idToLoad]);

  // o Loads the existing cart item's details into the fields
  //  so the customer can edit them.
  useEffect(() => {
    if (editCartItem) {
      const isItemCake = editCartItem.isCake;
      if (isItemCake) {
        const rawWeight = editCartItem.customization?.size || '1';
        setEnteredWeight(String(rawWeight).replace(/[^0-9.]/g, ''));
        setCakeMessage(editCartItem.customization?.message || '');
        setSpecialInstructions(editCartItem.customization?.specialInstructions || '');
        setDesignImage(editCartItem.customization?.designImageUrl || null);
      } else {
        setQuantity(editCartItem.quantity || 1);
      }
    }
  }, [editCartItem]);

  // When product loads: save it to Recently Viewed and 
  // load its reviews and related items
  useEffect(() => {
    if (product) {
      addToRecentlyViewed(product);
      countStep('product');
      fetchReviews();
      fetchRelatedProducts();
    }
  }, [product?.id]);

  // w Gets approved product reviews from Firebase and shows up to 3 reviews.
  const fetchReviews = async () => {
    if (!product) return;
    try {
      const q = query(collection(db, 'reviews'), where('productId', '==', product.id), where('isApproved', '==', true));
      const snap = await getDocs(q);
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setProductReviews(data);
    } catch (e) { console.error('Failed to load reviews', e); }
  };

  // w Load up to 5 other products from the same category for "You Might Also Like"
  const fetchRelatedProducts = async () => {
    if (!product) return;
    try {
      const all = await getAllProducts();
      const related = all.filter(p => p.category === product.category && p.id !== product.id).slice(0, 5);
      setRelatedProducts(related);
    } catch (e) { console.error(e); }
  };

  // w  Show loading spinner while product data is being fetched
  if (loadingProduct) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.white }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  // The product was removed from the menu (or could not be loaded)
  if (!product) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.white }}>
        <EmptyState
          title="Product not available"
          subtitle="This product is no longer on our menu, or could not be loaded."
          buttonLabel="Go Back"
          onButtonPress={() => navigation.goBack()}
        />
      </View>
    );
  }

  //  j Calculate stock status, cake weight multiplier,
  //  discount amount, and final total price
  // A product without a price is "on request": it has to be agreed in chat first
  const basePrice = toNumber(product.price);
  const isAvailable = isInStock(product) && basePrice > 0;
  const discount = getDiscount(product.discount);
  const isItemCake = soldByWeight(product);
  const multiplier = isItemCake ? (parseFloat(enteredWeight) || 0) : 1;
  const subtotal = basePrice * multiplier;
  const lineQuantity = isItemCake ? 1 : quantity;
  const totalPrice = Math.round(subtotal * lineQuantity * (1 - discount / 100));
  const discountAmount = subtotal * lineQuantity - totalPrice;

  // Format a price in PKR (or "Price on Request" if price is 0)
  const formatPrice = (amount) => amount === 0 ? 'Price on Request' : `PKR ${amount.toLocaleString()}`;
  const priceWithUnit = `${formatPrice(basePrice)}${basePrice > 0 ? ` ${perUnit(product)}` : ''}`;

  // Open phone gallery to pick an optional cake design reference photo
  const pickDesignImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.4 });
      if (!result.canceled) {
        setDesignImage(await prepareImage(result.assets[0].uri));
      }
    } catch (error) { showAlert('Photo not added', error.message); }
  };

  // w  Validate cake weight, build customization details,
  //  and update cart, add to cart, or open Checkout
  const handlePreAdd = (action) => {
    const isItemCake = soldByWeight(product);
    // Make sure customer entered a valid positive cake weight
    if (isItemCake) {
      const weightVal = parseFloat(enteredWeight);
      if (isNaN(weightVal) || weightVal < 0.5 || weightVal > 100) {
        showAlert('Weight required', 'Please enter a cake weight between 0.5 and 100 pounds.');
        return;
      }
    }
    const qty = isItemCake ? 1 : quantity;
    // w Collect selected weight, cake message, special notes
    // , and design photo
    const customization = {
      size: isItemCake ? `${parseFloat(enteredWeight)}lb` : '1pc',
      message: isItemCake ? cakeMessage : '',
      specialInstructions: isItemCake ? specialInstructions : '',
      designImageUrl: isItemCake ? designImage : null
    };

    // w Adds or updates a product in the cart and
    //  opens checkout or shows a success message.
    if (action === 'update') {
      updateCartItem(editCartItem.cartItemId, customization, qty);
      navigation.goBack();
    } else {
      addToCart(product, customization, qty);
      if (action === 'buy') navigation.navigate('CheckoutScreen');
    }
  };

  // w  Allows the customer to share product details and price with others.
  const handleShare = async () => {
    try {
      await Share.share({
        message: [`Check out ${product.name} from Alizay Baking!${totalPrice > 0 ? ` PKR ${totalPrice.toLocaleString()}` : ''}`, SITE_URL && SITE_URL + productPath(product)].filter(Boolean).join('\n'),
      });
    } catch (error) { console.error('Share error', error); }
  };

  // u Build 5 star icons (full, half, or empty) based on product rating
  const renderStars = (rating) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(<Ionicons key={i} name={i <= Math.floor(rating) ? 'star' : i - 0.5 <= rating ? 'star-half' : 'star-outline'} size={16} color="#FBBF24" />);
    }
    return stars;
  };

  const facts = foodFacts(product, shopSettings);

  // u Main Product Detail screen layout
  return (
    <KeyboardAvoidingView style={styles.container} behavior="padding">
      {/* Scrollable product details page */}
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Top big product photo with Back, Share, Favorite heart, and Discount badge */}
        <View style={styles.imageSection}>
          {/* Product photo (online URL or built-in local image) or placeholder icon */}
          {photoSource(product.image) ? (
            <Image
              source={photoSource(product.image)}
              style={styles.image}
              resizeMode="cover"
            />
          ) : (
            <>
              <Ionicons name="gift-outline" size={80} color={COLORS.gray} />
              <Text style={{ marginTop: 8, fontWeight: '700', color: COLORS.primaryDark }}>Photo coming soon</Text>
            </>
          )}
          {/*  u Floating Back button in top-left corner */}
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={COLORS.black} />
          </TouchableOpacity>
          {/*u  Floating Share and Favorite (heart) buttons in top-right corner */}
          <View style={styles.topRightBtns}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Share" style={styles.glassCircle} onPress={handleShare}>
              <Ionicons name="share-outline" size={20} color={COLORS.black} />
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={isFavorited(product.id) ? 'Remove from favorites' : 'Add to favorites'} style={styles.glassCircle} onPress={() => toggleFavorite(product.id)}>
              <Ionicons
                name={isFavorited(product.id) ? "heart" : "heart-outline"}
                size={20}
                color={COLORS.error}
              />
            </TouchableOpacity>
          </View>
          {/* o Red discount percentage tag in bottom-right corner of photo */}
          {discount > 0 && (
            <View style={styles.discountTag}>
              <Text style={styles.discountTagText}>{discount}% OFF</Text>
            </View>
          )}
        </View>

        {/* u Main product info card:
         name, per-pound price, stars, total price, stock status, and description */}
        <GlassCard style={styles.infoCard}>
          <Text style={styles.productName}>{product.name}</Text>
          <Text style={{ fontSize: 15, color: COLORS.primaryDark, fontWeight: '700', marginBottom: 8 }}>{priceWithUnit}</Text>
          {/* Star rating and total review count */}
          <View style={styles.ratingRow}>
            <View style={styles.starsRow}>{renderStars(stars.average)}</View>
            <Text style={styles.ratingText}>{stars.count > 0 ? `${stars.average} (${stars.count} ${stars.count === 1 ? 'review' : 'reviews'})` : 'No reviews yet'}</Text>
          </View>
          {/* Original price (crossed out if discounted), current price, and discount badge */}
          <View style={styles.priceRow}>
            {discount > 0 && <Text style={styles.originalPrice}>{formatPrice(subtotal * (isItemCake ? 1 : quantity))}</Text>}
            <Text style={styles.currentPrice}>{formatPrice(totalPrice)}</Text>
            {discount > 0 && (
              <View style={styles.discountBadge}>
                <Text style={styles.discountBadgeText}>{discount}% OFF</Text>
              </View>
            )}
          </View>
          {/* Green In Stock or red Out of Stock status row */}
          <View style={styles.availRow}>
            <Ionicons name={isAvailable ? 'checkmark-circle' : 'close-circle'} size={16} color={isAvailable ? COLORS.success : COLORS.error} />
            <Text style={[styles.availText, { color: isAvailable ? COLORS.success : COLORS.error }]}>
              {isAvailable ? 'In Stock' : isInStock(product) ? 'Price on request - please chat with us' : 'Out of Stock'}
            </Text>
          </View>
          {/* Expandable product description with Read more / Show less toggle */}
          {product.description && product.description.trim() !== '' && (
            <>
              <Text style={styles.description} numberOfLines={showFullDesc ? undefined : 3}>{product.description}</Text>
              <TouchableOpacity onPress={() => setShowFullDesc(!showFullDesc)}>
                <Text style={styles.readMore}>{showFullDesc ? 'Show less' : 'Read more'}</Text>
              </TouchableOpacity>
            </>
          )}
        </GlassCard>

        {/* What is in it and how early to order: only what the bakery has filled in */}
        <GlassCard style={styles.infoCard}>
          <Text style={styles.sectionTitle}>Good to Know</Text>
          {facts.badges.length > 0 && (
            <View style={styles.factBadges}>{facts.badges.map((name) => <Text key={name} style={styles.factBadge}>{name}</Text>)}</View>
          )}
          {facts.lead ? <Text style={styles.fact}>⏰ {facts.lead}</Text> : null}
          {facts.ingredients ? <Text style={styles.fact}><Text style={styles.factName}>Ingredients: </Text>{facts.ingredients}</Text> : null}
          {facts.contains ? <Text style={styles.fact}><Text style={styles.factName}>Contains: </Text>{facts.contains}</Text> : null}
          {facts.unknown ? <Text style={styles.fact}><Text style={styles.factName}>Please ask us before ordering: </Text>{facts.unknown}</Text> : null}
          <Text style={styles.fact}>{ALLERGY_HINT}</Text>
          <WhatsAppButton message={`Assalam o Alaikum, I have a question about ${product.name}: `} style={{ marginTop: 8 }} />
        </GlassCard>

        {/* u customize your cake  */}
        {isAvailable && soldByWeight(product) && !product.name?.toLowerCase().includes('graduation') && (
          <GlassCard style={styles.customCard}>
            <Text style={styles.sectionTitle}>Customize Your Cake</Text>

            {/* u Required cake weight input (numbers and decimals only) */}
            <Text style={styles.label}>Select Weight (pounds) *</Text>
            <TextInput
              style={styles.weightInput}
              keyboardType="decimal-pad"
              placeholder="e.g. 1.5, 2, 3.5"
              placeholderTextColor={COLORS.gray}
              value={enteredWeight}
              onChangeText={text => {
                let cleaned = text.replace(/[^0-9.]/g, '');
                const parts = cleaned.split('.');
                if (parts.length > 2) {
                  cleaned = parts[0] + '.' + parts.slice(1).join('');
                }
                setEnteredWeight(cleaned);
              }}
            />

            {/* u Optional cake message input (max 50 characters) */}
            <Text style={styles.label}>Message on Cake (optional)</Text>
            <View style={styles.messageInputWrapper}>
              <TextInput style={styles.messageInput} placeholder="e.g. Happy Birthday Sarah!" placeholderTextColor={COLORS.gray} value={cakeMessage} onChangeText={text => setCakeMessage(text.slice(0, 50))} maxLength={50} />
              <Text style={styles.charCount}>{cakeMessage.length}/50</Text>
            </View>

            {/* u Optional special notes for the baker */}
            <Text style={styles.label}>Special Instructions (optional)</Text>
            <TextInput style={styles.textArea} placeholder="Any special requests for our baker..." placeholderTextColor={COLORS.gray} multiline numberOfLines={3} textAlignVertical="top" value={specialInstructions} onChangeText={setSpecialInstructions} />

            {/* u Optional cake design reference photo uploader */}
            <Text style={styles.label}>Upload Design Reference</Text>
            {designImage ? (
              <View style={styles.uploadedImageBox}>
                <View style={styles.uploadedPreview}>
                  <Ionicons name="image" size={30} color={COLORS.primary} />
                  <Text style={styles.uploadedText}>Image selected</Text>
                </View>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Remove the photo" onPress={() => setDesignImage(null)}><Ionicons name="close-circle" size={24} color={COLORS.error} /></TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.uploadBox} onPress={pickDesignImage}>
                <Ionicons name="cloud-upload-outline" size={28} color={COLORS.primary} />
                <Text style={styles.uploadText}>Upload Design Reference</Text>
              </TouchableOpacity>
            )}
          </GlassCard>
        )}

        {/* u Quantity plus/minus picker (shown for non-cake items like cupcakes, cookies, donuts) */}
        {isAvailable && !soldByWeight(product) && (
          <GlassCard style={styles.quantityCard}>
            <Text style={styles.sectionTitle}>Select Quantity</Text>
            <View style={styles.quantityStepperRow}>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="One less"
                style={styles.stepperBtn}
                onPress={() => setQuantity(prev => Math.max(1, prev - 1))}
              >
                <Ionicons name="remove" size={20} color={COLORS.primary} />
              </TouchableOpacity>
              <Text style={styles.quantityText}>{quantity}</Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="One more"
                style={styles.stepperBtn}
                onPress={() => setQuantity(prev => prev + 1)}
              >
                <Ionicons name="add" size={20} color={COLORS.primary} />
              </TouchableOpacity>
            </View>
          </GlassCard>
        )}

        {/* u Price breakdown card showing base price, weight, quantity, subtotal, discount, and final total */}
        <GlassCard style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>
              Price
            </Text>
            <Text style={styles.summaryValue}>
              {priceWithUnit}
            </Text>
          </View>
          {soldByWeight(product) && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Selected Weight</Text>
              <Text style={styles.summaryValue}>{enteredWeight ? `${enteredWeight} lb` : '—'}</Text>
            </View>
          )}
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Quantity</Text>
            <Text style={styles.summaryValue}>{soldByWeight(product) ? 1 : quantity}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>{formatPrice(subtotal * (soldByWeight(product) ? 1 : quantity))}</Text>
          </View>
          {discountAmount > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Discount ({discount}%)</Text>
              <Text style={[styles.summaryValue, { color: COLORS.error }]}>-{formatPrice(discountAmount)}</Text>
            </View>
          )}
          <View style={styles.divider} />
          <View style={styles.summaryRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatPrice(totalPrice)}</Text>
          </View>
        </GlassCard>

        {/* u Customer Reviews section
         (shown only if this product has approved reviews) */}
        {shownReviews.length > 0 && (
          <View style={styles.sectionSpacing}>
            <Text style={[styles.sectionTitle, { marginLeft: 16 }]}>Customer Reviews</Text>
            {shownReviews.slice(0, 3).map(review => (
              <View key={review.id} style={{ marginHorizontal: 16 }}><ReviewCard review={review} onReport={reportReview} /></View>
            ))}
          </View>
        )}

        {/*u  "You Might Also Like" horizontal slider of similar products */}
        {relatedProducts.length > 0 && (
          <View style={styles.sectionSpacing}>
            <Text style={[styles.sectionTitle, { marginLeft: 16 }]}>You Might Also Like</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16 }}>
              {relatedProducts.map(p => (
                <ProductCard key={p.id} product={p} onPress={() => navigation.push('ProductDetail', { product: p })} onAddToCart={() => navigation.push('ProductDetail', { product: p })} />
              ))}
            </ScrollView>
          </View>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* u chat ad buy  */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {/* Open live Chat screen asking about this specific product */}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Chat about this product" style={styles.chatIconBtn} onPress={() => navigation.navigate('MessageScreen', { productInfo: { id: product.id, name: product.name, price: totalPrice } })}>
          <Ionicons name="chatbubble-ellipses-outline" size={24} color={COLORS.primary} />
        </TouchableOpacity>
        {/* Show UPDATE CART when editing an item, or ADD and BUY NOW for a new order */}
        {editCartItem ? (
          <TouchableOpacity style={[styles.buyBtn, !isAvailable && { backgroundColor: COLORS.gray }]} onPress={() => handlePreAdd('update')} disabled={!isAvailable}>
            <Ionicons name="refresh" size={20} color={COLORS.white} style={{ marginRight: 8 }} />
            <Text style={styles.buyBtnText}>UPDATE CART</Text>
          </TouchableOpacity>
        ) : (
          <>
            <TouchableOpacity style={[styles.cartBtnSecondary, !isAvailable && { backgroundColor: COLORS.lightGray }]} onPress={() => handlePreAdd('cart')} disabled={!isAvailable}>
              <Ionicons name="cart-outline" size={20} color={!isAvailable ? COLORS.gray : COLORS.primaryDark} style={{ marginRight: 6 }} />
              <Text style={[styles.cartBtnTextSecondary, !isAvailable && { color: COLORS.gray }]}>ADD</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.buyBtn, !isAvailable && { backgroundColor: COLORS.gray }]} onPress={() => handlePreAdd('buy')} disabled={!isAvailable}>
              <Ionicons name="checkmark-circle-outline" size={20} color={COLORS.white} style={{ marginRight: 8 }} />
              <Text style={styles.buyBtnText}>BUY NOW</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

// Product Detail screen styles
const styles = StyleSheet.create({
  // Screen layout, top product photo, and floating corner button styles
  container: { flex: 1, backgroundColor: COLORS.white },
  imageSection: { height: 280, backgroundColor: '#E8F4FD', alignItems: 'center', justifyContent: 'center', position: 'relative' },
  image: { width: '100%', height: '100%' },
  backBtn: { position: 'absolute', top: 50, left: 16, width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.cardBg, alignItems: 'center', justifyContent: 'center', ...SHADOWS.light },
  topRightBtns: { position: 'absolute', top: 50, right: 16, gap: 10 },
  glassCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.cardBg, alignItems: 'center', justifyContent: 'center', marginBottom: 8, ...SHADOWS.light },
  discountTag: { position: 'absolute', bottom: 16, right: 16, backgroundColor: COLORS.error, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  discountTagText: { color: COLORS.white, fontWeight: 'bold', fontSize: 14 },
  // Product title, rating, price, stock status, and description styles
  infoCard: { margin: 16, padding: 20 },
  factBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  factBadge: { fontSize: 13, fontWeight: '700', color: COLORS.primaryDark, backgroundColor: COLORS.accentLight, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, overflow: 'hidden' },
  fact: { fontSize: 14, color: COLORS.black, lineHeight: 21, marginBottom: 6 },
  factName: { fontWeight: '700' },
  productName: { fontSize: 22, fontWeight: 'bold', color: COLORS.black, marginBottom: 8 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  starsRow: { flexDirection: 'row', gap: 2 },
  ratingText: { fontSize: 13, color: COLORS.gray },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  originalPrice: { fontSize: 16, color: COLORS.gray, textDecorationLine: 'line-through' },
  currentPrice: { fontSize: 24, fontWeight: 'bold', color: COLORS.primaryDark },
  discountBadge: { backgroundColor: COLORS.error, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  discountBadgeText: { color: COLORS.white, fontSize: 11, fontWeight: 'bold' },
  availRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  availText: { fontSize: 13, fontWeight: '600' },
  description: { fontSize: 14, color: COLORS.gray, lineHeight: 21 },
  readMore: { color: COLORS.primaryDark, fontWeight: '600', fontSize: 13, marginTop: 4 },
  // Cake customization form inputs and photo upload box styles
  customCard: { marginHorizontal: 16, marginBottom: 16, padding: 20 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.black, marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '700', color: COLORS.black, marginBottom: 8, marginTop: 14 },
  messageInputWrapper: { position: 'relative' },
  messageInput: { backgroundColor: COLORS.lightGray, borderRadius: 12, padding: 14, fontSize: 14, color: COLORS.black, borderWidth: 1, borderColor: 'transparent' },
  charCount: { position: 'absolute', right: 14, bottom: 14, fontSize: 11, color: COLORS.gray },
  textArea: { backgroundColor: COLORS.lightGray, borderRadius: 12, padding: 14, fontSize: 14, color: COLORS.black, minHeight: 80, borderWidth: 1, borderColor: 'transparent' },
  uploadBox: { borderWidth: 1.5, borderColor: COLORS.primary, borderStyle: 'dashed', borderRadius: 12, padding: 20, alignItems: 'center', backgroundColor: 'rgba(135, 206, 235, 0.05)' },
  weightInput: { backgroundColor: COLORS.lightGray, borderRadius: 12, padding: 14, fontSize: 14, color: COLORS.black, borderWidth: 1, borderColor: COLORS.lightGray },
  uploadText: { color: COLORS.primaryDark, fontWeight: '600', marginTop: 6 },
  uploadedImageBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: COLORS.lightGray, borderRadius: 12, padding: 14 },
  uploadedPreview: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  uploadedText: { color: COLORS.success, fontWeight: '600' },
  // Price breakdown summary card and reviews spacing styles
  summaryCard: { marginHorizontal: 16, marginBottom: 16, padding: 20 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  summaryLabel: { fontSize: 14, color: COLORS.gray },
  summaryValue: { fontSize: 14, fontWeight: '600', color: COLORS.black },
  divider: { height: 1, backgroundColor: COLORS.lightGray, marginVertical: 10 },
  totalLabel: { fontSize: 18, fontWeight: 'bold', color: COLORS.black },
  totalValue: { fontSize: 20, fontWeight: 'bold', color: COLORS.primaryDark },
  sectionSpacing: { marginTop: 8, marginBottom: 24 },
  seeAllReviews: { color: COLORS.gray, textAlign: 'center', marginTop: 8, fontWeight: '500' },
  // Sticky bottom action bar (Chat, Add to Cart, Buy Now) styles
  bottomBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 16, backgroundColor: COLORS.white, borderTopWidth: 1, borderTopColor: '#f1f5f9', gap: 12 },
  chatIconBtn: { width: 54, height: 54, borderRadius: 16, backgroundColor: 'rgba(135, 206, 235, 0.1)', borderWidth: 1, borderColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  cartBtnSecondary: { flex: 0.8, height: 54, flexDirection: 'row', borderRadius: 16, backgroundColor: 'rgba(135, 206, 235, 0.1)', borderWidth: 1, borderColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  cartBtnTextSecondary: { color: COLORS.primaryDark, fontWeight: '900', fontSize: 16, letterSpacing: 0.5 },
  buyBtn: { flex: 1.2, height: 54, flexDirection: 'row', borderRadius: 16, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', ...SHADOWS.medium },
  buyBtnText: { color: COLORS.white, fontWeight: '900', fontSize: 16, letterSpacing: 0.5 },
  // Quantity plus/minus stepper card styles
  quantityCard: { marginHorizontal: 16, marginBottom: 16, padding: 20 },
  quantityStepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, marginTop: 10 },
  stepperBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.white },
  quantityText: { fontSize: 22, fontWeight: 'bold', color: COLORS.black, minWidth: 40, textAlign: 'center' },
});
