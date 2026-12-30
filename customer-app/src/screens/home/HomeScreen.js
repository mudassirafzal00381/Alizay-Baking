//  Bottom Bar Home 
//  search bar, offer banners, categories, 
// custom cake card, menu, reviews , footer

// Import React, React Native UI, navigation, Firebase, and helper hooks
import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TextInput,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  Image,
  ImageBackground,
  Linking,
  Modal,
  TouchableWithoutFeedback,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { COLORS } from '../../constants/colors';
import { SIZES, SHADOWS } from '../../constants/theme';
import { LinearGradient } from 'expo-linear-gradient';
import { CATEGORIES, QUICK_ACTIONS } from '../../constants/dummyData';
import { getAllProducts, getBanners, getReviews, getAllCategories, getAllQuickActions, getHomeSliders, addReview } from '../../firebase/productService';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useNotifications } from '../../hooks/useNotifications';
import { useRecentlyViewed } from '../../hooks/useRecentlyViewed';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { toNumber } from '../../utils/pricing';
import { soldByWeight } from '../../utils/units';
import { isInStock } from '../../utils/stock';
import { customWords } from '../../utils/shopWords';
import { whatsappUrl } from '../../utils/whatsapp';
import { showAlert } from '../../utils/dialog';


// Import reusable home screen cards, sliders, and popups
import BannerSlider from '../../components/BannerSlider';
import ImageGallerySlider from '../../components/ImageGallerySlider';
import CategoryCard from '../../components/CategoryCard';
import QuickActionCard from '../../components/QuickActionCard';
import ProductCard from '../../components/ProductCard';
import ReviewCard from '../../components/ReviewCard';
import { useReviews } from '../../utils/reviews';
import { fitsOccasion } from '../../utils/occasions';
import SectionHeader from '../../components/SectionHeader';
import NotificationBadge from '../../components/NotificationBadge';
import { HomeScreenSkeleton } from '../../components/SkeletonLoader';
import Toast from 'react-native-toast-message';
import EmptyState from '../../components/EmptyState';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import AddReviewModal from '../../components/AddReviewModal';

// Gets the device screen width and stores it in SCREEN_WIDTH.
const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Main Home screen component
const HomeScreen = () => {
  // Hooks for navigation, cart count, unread notifications,
  //  and recently viewed items
  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const { cartCount, addToCart } = useCart();
  const { unreadCount } = useNotifications(navigation, { handlePush: true });
  const { recentlyViewed, addToRecentlyViewed, clearRecentlyViewed } = useRecentlyViewed();

  // States holding data loaded from Firebase 
  // (banners, products, reviews, categories, quick actions, sliders)
  const [banners, setBanners] = useState([]);
  const [products, setProducts] = useState([]);
  const [reviews, setReviews] = useState([]);
  const { shown: shownReviews, report: reportReview } = useReviews(reviews);
  const [dbCategories, setDbCategories] = useState([]);
  const [dbQuickActions, setDbQuickActions] = useState([]);
  const [homeSliders, setHomeSliders] = useState([]);
  // States for loading, pull-to-refresh, search text, 
  // popups, and bakery settings
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [isAddReviewVisible, setIsAddReviewVisible] = useState(false);
  const [globalSettings, setGlobalSettings] = useState(null);
  const [isLogoModalVisible, setIsLogoModalVisible] = useState(false);

  // stores cake types , prices in component
  // so the app can use or update them
  const [pricingTiers, setPricingTiers] = useState([
    { id: 'sponge', name: 'Sponge / Cream', price: 1200 },
    { id: 'premium', name: 'Premium Flavours', price: 1500 },
    { id: 'fondant', name: 'Fondant Art', price: 2000 },
    { id: 'sculpted', name: '3D / Sculpted', price: 2500 },
  ]);

  // A bakery always has something on the menu: an empty list means that it could not be loaded
  const menuMissing = !loading && products.length === 0;
  const { isConnected } = useNetworkStatus();
  useEffect(() => {
    if (isConnected && menuMissing) loadData(); // the internet is back
  }, [isConnected]);

  // Loads data when the screen opens
  useEffect(() => {
    loadData();
  }, []);


  // Gets cake prices and settings from Firebase 
  // automatically updates the app whenever they change.
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'settings', 'global'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setGlobalSettings(data);
        if (data.customPricingTiers && Array.isArray(data.customPricingTiers)) {
          setPricingTiers(data.customPricingTiers.filter(tier => tier?.name));
        } else {
          // Use older price fields if the new pricing table is not set up yet
          setPricingTiers([
            { id: 'sponge', name: 'Sponge / Cream', price: Number(data.customSpongePrice) || 1200 },
            { id: 'premium', name: 'Premium Flavours', price: Number(data.customPremiumPrice) || 1500 },
            { id: 'fondant', name: 'Fondant Art', price: Number(data.customFondantPrice) || 2000 },
            { id: 'sculpted', name: '3D / Sculpted', price: Number(data.customSculptedPrice) || 2500 },
          ]);
        }
      }
    }, (error) => console.warn('Could not load shop settings:', error?.message));
    return () => unsub();
  }, []);


  // Load banners, products, reviews, categories, quick actions,
  //  and sliders from Firebase
  const loadData = async (isRefresh = false) => {

    // isRefresh checks whether the data is being refreshed
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    // load all home screen data at the same time
    try {
      const [bannersData, productsData, reviewsData, categoriesData, quickActionsData, slidersData] = await Promise.all([
        getBanners(),
        getAllProducts(),
        getReviews(5),
        getAllCategories(),
        getAllQuickActions(),
        getHomeSliders(),
      ]);
      setBanners(bannersData);
      setProducts(productsData);
      setReviews(reviewsData);
      setHomeSliders(slidersData);

      // Gets active categories from the database.
      //  If no categories uses  default CATEGORIES list
      const activeCats = categoriesData.length > 0
        ? categoriesData.filter(c => c.status === 'Active' || !c.status)
        : CATEGORIES;
      setDbCategories(activeCats);


      const activeActions = quickActionsData.length > 0
        ? quickActionsData.filter(q => q.status === 'Active' || !q.status)
        : QUICK_ACTIONS;
      // An occasion without any product is not shown
      setDbQuickActions(activeActions.filter((q) => q.category === 'custom_builder' || !q.label || productsData.some((p) => fitsOccasion(p, q.label))));

    } catch (error) {
      console.error('Error loading home data:', error);
    } finally {
      // Stop loading spinner when finished
      if (isRefresh)
        setRefreshing(false);
      else setLoading(false);
    }
  };

  // refresh -reload 
  const onRefresh = () => {
    loadData(true);
  };

  // Pick  Featured product 
  const featuredProducts = products.filter(p => p.featured === true);

  //  Searches products by name or category 
  // shows matching products.
  //  search box empty,no search results.
  const filteredProducts = searchQuery.trim()
    ? products.filter(p => {
      const term = searchQuery.trim().toLowerCase();
      return (p.name || '').toLowerCase().includes(term) || (p.category || '').toLowerCase().includes(term);
    })
    : [];

  // Show current menu data for recently viewed items (skip products no longer sold)
  const liveRecentlyViewed = recentlyViewed
    .map(item => products.find(p => p.id === item.id))
    .filter(Boolean);

  //  10 random products-display  "Our Menu" 
  const randomMenuProducts = React.useMemo(() => {
    if (!products || products.length <= 10) return products || [];
    const shuffled = [...products].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, 10);
  }, [products]);

  // When customer taps a category: open Custom Cake Builder or Category Product List
  const handleCategoryPress = (category) => {
    if ((category.name || '').toLowerCase().includes('custom')) {
      navigation.navigate('CustomCakeBuilder', { initialCategory: category });
    } else {
      navigation.navigate('ProductList', { category: category.name, title: category.name });
    }
  };

  // taps an occasion card
  const handleQuickAction = (action) => {
    if (action.category === 'custom_builder') {
      navigation.navigate('CustomCakeBuilder');
    } else {
      navigation.navigate('ProductList', { category: null, occasion: action.label, title: action.label });
    }
  };

  // When customer taps a product:
  //  save to Recently Viewed and open Product Detail
  const handleProductPress = (product) => {
    addToRecentlyViewed(product);
    if (product.category?.toLowerCase() === 'custom cakes') {
      navigation.navigate('CustomCakeBuilder');
    } else {
      navigation.navigate('ProductDetail', { product });
    }
  };

  // Cakes need a weight and "price on request" items need a chat first, so those
  // open the product page. Everything else goes straight into the cart.
  const handleAddToCartAction = (product) => {
    if (soldByWeight(product) || !isInStock(product) || toNumber(product.price) <= 0) {
      handleProductPress(product);
      return;
    }
    addToCart(product, {}, 1);
  };

  // Open all bakery products list 
  const handleSeeAllProducts = () => {
    navigation.navigate('ProductList', { category: null, title: 'All Products' });
  };

  // Open the full list of Featured products only
  const handleSeeAllFeaturedProducts = () => {
    navigation.navigate('ProductList', { category: null, title: 'Featured Products', featuredOnly: true });
  };

  // Save a new customer review to Firebase 
  // (waits for admin approval)
  const openReview = () => {
    if (currentUser) { setIsAddReviewVisible(true); return; }
    Toast.show({ type: 'info', text1: 'Login Required', text2: 'Please log in to write a review.' });
    navigation.navigate('Login');
  };
  const handleAddReview = async (reviewData) => {
    // The product page looks for reviews by product ID, so find the product that was typed
    const typedName = String(reviewData.productName || '').trim().toLowerCase();
    const product = typedName && products.find(p => String(p.name || '').trim().toLowerCase() === typedName);
    const result = await addReview({
      ...reviewData,
      userId: currentUser?.uid || '',
      ...(product ? { productId: product.id } : {})
    });
    if (!result.success) throw new Error('Failed to submit review. Please try again.');
    showAlert('Thank you!', 'Your review has been submitted and will appear after approval.');
  };

  // Open corect link
  // Open the bakery's WhatsApp, Instagram, or Facebook page
  const handleSocialLink = async (platform) => {
    let url = '';
    switch (platform) {
      case 'whatsapp':
        url = whatsappUrl(globalSettings);
        break;
      case 'instagram':
        url = globalSettings?.instagram || '';
        break;
      case 'facebook':
        url = globalSettings?.facebook || '';
        break;
      case 'tiktok':
        url = globalSettings?.tiktok || '';
        break;
    }
    // The bakery has not added this link in the admin settings yet
    if (!url) {
      showAlert('Coming soon', `Our ${platform} link is not available yet. Please use the in-app chat.`);
      return;
    }
    // Do not ask canOpenURL first: Android 11+ answers "no" for apps it hides, even when the link opens
    try {
      await Linking.openURL(/^https?:\/\//.test(url) ? url : `https://${url}`);
    } catch (error) {
      showAlert('Notice', `Unable to open ${platform}.`);
    }
  };

  // If the customer typed a search word, 
  // show search results instead of the normal home feed
  if (searchQuery.trim()) {
    return (
      <View style={styles.container}>
        {/* Top header bar */}
        {renderHeader()}
        {/* Search input box */}
        {renderSearchBar()}

        {/* Shows the number of matching products , search word. */}
        <View style={styles.searchResultsHeader}>
          <Text style={styles.searchCountText}>
            {filteredProducts.length} results for '{searchQuery}'
          </Text>
        </View>

        {/* Show matching products in 2 columns, 
        or empty message if none found */}
        {filteredProducts.length > 0 ? (
          <FlatList
            data={filteredProducts}
            renderItem={({ item }) => (
              <ProductCard
                product={item}
                onPress={() => handleProductPress(item)}
                onAddToCart={() => handleProductPress(item)}
              />
            )}
            keyExtractor={item => item.id}
            numColumns={2}
            contentContainerStyle={styles.searchResults}
            showsVerticalScrollIndicator={false}
          />
        ) : (
          <View style={styles.emptySearch}>
            <Text style={styles.emptyEmoji}>😕</Text>
            <Text style={styles.emptyText}>No cakes found</Text>
            <Text style={styles.emptySubtext}>Try a different search term</Text>
          </View>
        )}
      </View>
    );
  }
  // UI
  // TEXT
  // Build the top header bar with bakery logo, app name,
  //  notifications bell, and cart icon
  function renderHeader() {
    return (
      <View style={styles.header}>
        {/* Left side: clickable bakery logo and brand name */}
        <View style={styles.headerLeft}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Show the logo" onPress={() => setIsLogoModalVisible(true)}>
            <Image
              source={require('../../../assets/logo.png')}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </TouchableOpacity>
          <Text style={styles.appName}>Alizay Baking</Text>
        </View>

        {/* Right side: notifications bell and cart icon with 
        count badges */}
        <View style={styles.headerRight}>

          {/* Open Notifications screen */}
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Notifications" style={styles.headerIcon} onPress={() => navigation.navigate('NotificationsScreen')}>
            <Ionicons name="notifications-outline" size={24} color={COLORS.black} />
            <NotificationBadge count={unreadCount} />
          </TouchableOpacity>

          {/* Open Cart tab and show red item count badge */}
          <TouchableOpacity
            style={styles.headerIcon}
            accessibilityRole="button"
            accessibilityLabel="Cart"
            onPress={() => navigation.navigate('MainTabs', { screen: 'CartTab' })}
          >
            <Ionicons name="cart-outline" size={24} color={COLORS.black} />
            {cartCount > 0 && (
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>{cartCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Build the search bar box where customers search 
  // cakes by name or category
  function renderSearchBar() {
    return (
      <View style={[styles.searchBar, searchFocused && styles.searchBarFocused]}>
        <Ionicons name="search" size={20} color={searchFocused ? COLORS.primary : COLORS.gray} />
        {/* Search text input box */}
        <TextInput
          style={styles.searchInput}
          placeholder="Search for delicious cakes..."
          placeholderTextColor={COLORS.gray}
          value={searchQuery}
          onChangeText={setSearchQuery}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
        />
        {/* Show Clear (X) button while typing,
                empty x no show       */}
        {searchQuery.length > 0 ? (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Clear the search" onPress={() => setSearchQuery('')} style={styles.searchClearBtn}>
            <Ionicons name="close-circle" size={20} color={COLORS.gray} />
          </TouchableOpacity>
        ) : (
          <View style={styles.searchFilterBtn}>
            <Ionicons name="options-outline" size={18} color={COLORS.primaryDark} />
          </View>
        )}
      </View>
    );
  }

  // Main Home screen layout
  return (
    <View style={styles.container}>
      {/* Top bakery header bar */}
      {renderHeader()}

      {/* Scrollable home feed with pull-to-refresh */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} tintColor={COLORS.primary} />
        }
      >
        {/* Cake search bar */}
        {renderSearchBar()}

        {/* Advance order notice reminder banner */}
        <View style={styles.noticeCard}>
          <View style={styles.noticeBorder} />
          <Text style={styles.noticeText}>
            ⏰ Please order early. {customWords(globalSettings)}
          </Text>
        </View>

        {/* Show loading placeholder while data loads,
         then show all home sections */}
        {loading ? <HomeScreenSkeleton /> : menuMissing ? (
          <EmptyState icon="cloud-offline-outline" title="The menu could not be loaded" subtitle="Please check your internet and try again." buttonLabel="Try Again" onButtonPress={() => loadData()} />
        ) : (
          <>

            {/* Today's Offers */}
            <View style={{ paddingHorizontal: 16, marginBottom: 12, marginTop: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ fontSize: 22, fontWeight: '900', color: COLORS.primaryDark, letterSpacing: 0.5 }}>
                  Today's Offers
                </Text>
                <View style={{
                  backgroundColor: '#ffedd5',
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 12,
                  marginLeft: 8,
                  borderWidth: 1,
                  borderColor: '#fdba74'
                }}>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#c2410c', textTransform: 'uppercase', letterSpacing: 1 }}>✨ Fresh Deals</Text>
                </View>
              </View>
              <Text style={{ fontSize: 13, color: COLORS.gray, marginTop: 4, fontStyle: 'italic' }}>
                Baked fresh daily with the finest ingredients.
              </Text>
            </View>
            <BannerSlider banners={banners} />

            {/* Extra image gallery slider 
            (shown only if admin added slider photos) */}
            {/* homeSliders contains images. */}
            {homeSliders && homeSliders.length > 0 && (
              <View style={{ marginTop: -12 }}>
                <ImageGallerySlider images={homeSliders} />
              </View>
            )}

            {/* Shop by Occasion horizontal quick action cards */}
            <View style={styles.sectionSpacing}>
              <SectionHeader title="Shop by Occasion" uppercase={true} />
              <FlatList
                data={dbQuickActions}
                renderItem={({ item }) => <QuickActionCard action={item} onPress={() => handleQuickAction(item)} />}
                keyExtractor={item => item.id || item.label}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalList}
              />
            </View>

            {/* Shop by Category 3-column grid (first 6 categories) */}
            <View style={styles.sectionSpacing}>
              <SectionHeader title="Shop by Category" actionLabel="See All" onAction={() => navigation.navigate('AllCategoriesScreen')} uppercase={true} />
              <FlatList
                data={dbCategories.slice(0, 6)}
                renderItem={({ item }) => <CategoryCard category={item} onPress={() => handleCategoryPress(item)} />}
                keyExtractor={item => item.id}
                numColumns={3}
                scrollEnabled={false}
                contentContainerStyle={styles.categoryGrid}
              />
            </View>

            {/* Featured Products horizontal slider */}
            <View style={styles.sectionSpacing}>
              <SectionHeader title="Featured Products" actionLabel="See All" onAction={handleSeeAllFeaturedProducts} />
              <FlatList
                data={featuredProducts}
                renderItem={({ item }) => <ProductCard product={item} onPress={() => handleProductPress(item)} onAddToCart={() => handleAddToCartAction(item)} />}
                keyExtractor={item => item.id}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalList}
              />
            </View>

            {/* Custom Cake Order card with live per-pound price list */}
            <View style={styles.sectionSpacing}>
              <SectionHeader title="Design Custom Cakes" />
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => navigation.navigate('CustomCakeBuilder')}
                style={styles.customCakeBanner}
              >
                <LinearGradient
                  colors={[COLORS.primary, COLORS.primaryDark]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.customCakeGradient}
                >
                  <View style={styles.customCakeContent}>
                    <View style={{ flex: 1 }}>

                      {/* DESIGN CUSTOM CAKE  */}
                      <View style={styles.customCakeBadge}>
                        <Text style={styles.customCakeBadgeText}>✨ 100% Personalized</Text>
                      </View>

                      <Text style={styles.customCakeTitle}>Create Your Dream Order</Text>
                      <Text style={styles.customCakeSubtitle}>You can create anything like cupcakes, cakes, donuts, brownies...</Text>

                      {/* Live price list per pound synced from store settings */}
                      <View style={styles.miniPriceTable}>
                        {pricingTiers.map((tier, idx) => {
                          // Pick a matching emoji based on the cake tier name
                          let emoji = '🍰';
                          const lowerName = String(tier.name).toLowerCase();
                          if (lowerName.includes('sponge') || lowerName.includes('cream')) emoji = '🎂';
                          else if (lowerName.includes('premium') || lowerName.includes('flavo') || lowerName.includes('chocolate')) emoji = '🍫';
                          else if (lowerName.includes('fondant') || lowerName.includes('art')) emoji = '🎨';
                          else if (lowerName.includes('3d') || lowerName.includes('sculpt') || lowerName.includes('special')) emoji = '🌟';


                          // **Purpose:** Displays each cake category with its emoji, name,
                          //  and price per pound (lb) in a small price table.
                          return (
                            <View key={tier.id || idx} style={styles.miniPriceRow}>
                              <Text style={styles.priceRowText}>{emoji} {tier.name}</Text>
                              <Text style={styles.priceRowVal}>PKR {toNumber(tier.price).toLocaleString()} / lb</Text>
                            </View>
                          );
                        })}
                      </View>

                      {/* Design Now button */}
                      <View style={styles.designBtn}>
                        <Text style={styles.designBtnText}>Design Now</Text>
                      </View>
                    </View>

                  </View>
                </LinearGradient>
              </TouchableOpacity>
            </View>

            {/* Recently Viewed products horizontal slider 
            (shown when customer has viewed items) */}
            {liveRecentlyViewed.length > 0 && (
              <View style={styles.sectionSpacing}>
                <SectionHeader title="Recently Viewed" actionLabel="Clear" onAction={clearRecentlyViewed} />
                <FlatList
                  data={liveRecentlyViewed}
                  renderItem={({ item }) => <ProductCard product={item} onPress={() => handleProductPress(item)} onAddToCart={() => handleAddToCartAction(item)} />}
                  keyExtractor={item => item.id}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.horizontalList}
                />
              </View>
            )}

            {/* Our Menu 2-column grid showing up to 10 random products */}
            <View style={styles.sectionSpacing}>
              <SectionHeader title="Our Menu" actionLabel="View More" onAction={handleSeeAllProducts} />
              <FlatList
                data={randomMenuProducts}
                renderItem={({ item }) => <ProductCard product={item} onPress={() => handleProductPress(item)} onAddToCart={() => handleAddToCartAction(item)} />}
                keyExtractor={item => item.id}
                numColumns={2}
                scrollEnabled={false}
                contentContainerStyle={styles.productGrid}
              />
              {/* Show "See All Products" 
              button if there are more than 10 products */}
              {products.length > 10 && (
                <TouchableOpacity
                  style={{ backgroundColor: COLORS.primaryLight, padding: 12, borderRadius: 12, alignItems: 'center', marginTop: 10, marginHorizontal: SIZES.spacingMd }}
                  onPress={handleSeeAllProducts}
                >
                  <Text style={{ color: COLORS.primaryDark, fontWeight: 'bold', fontSize: 14 }}>See All Products ({products.length})</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Customer Reviews horizontal slider and Add Review button */}
            <View style={styles.sectionSpacing}>
              <SectionHeader title="Our Customer Reviews" />
              <FlatList
                data={shownReviews}
                renderItem={({ item }) => <ReviewCard review={item} onReport={reportReview} />}
                keyExtractor={item => item.id}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalList}
              />

              {/*  Add Your Review  button */}
              {/* Button to open the Add Your Review popup */}
              <TouchableOpacity
                style={{
                  backgroundColor: COLORS.primary,
                  padding: 14,
                  borderRadius: 12,
                  alignItems: 'center',
                  marginTop: 16,
                  marginHorizontal: 16,
                  shadowColor: COLORS.primary,
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.2,
                  shadowRadius: 8,
                  elevation: 4
                }}
                onPress={openReview}
              >
                <Text style={{ color: COLORS.white, fontWeight: 'bold', fontSize: 15 }}>Add Your Review</Text>
              </TouchableOpacity>
            </View>

            {/* Bottom bakery footer with logo, 
            description, social links, and copyright */}
            <View style={styles.footerContainer}>
              {/* Footer logo and bakery name */}
              <View style={styles.footerTop}>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Show the logo" onPress={() => setIsLogoModalVisible(true)}>
                  <Image
                    source={require('../../../assets/logo.png')}
                    style={styles.footerLogo}
                    resizeMode="contain"
                  />
                </TouchableOpacity>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={styles.footerBrand}>Alizay Baking</Text>
                </View>
              </View>

              {/* Short bakery description */}
              <Text style={styles.footerDesc}>
                Make moments of joy with every bite. Baked fresh daily with the finest ingredients to bring you the most delicious and beautiful cakes for your special occasions.
              </Text>

              {/* WhatsApp, Instagram, Facebook and TikTok buttons */}
              <View style={styles.socialContainer}>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="WhatsApp" style={styles.socialIconBtn} onPress={() => handleSocialLink('whatsapp')}>
                  <Ionicons name="logo-whatsapp" size={22} color={COLORS.primary} />
                </TouchableOpacity>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Instagram" style={styles.socialIconBtn} onPress={() => handleSocialLink('instagram')}>
                  <Ionicons name="logo-instagram" size={22} color={COLORS.primary} />
                </TouchableOpacity>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Facebook" style={styles.socialIconBtn} onPress={() => handleSocialLink('facebook')}>
                  <Ionicons name="logo-facebook" size={22} color={COLORS.primary} />
                </TouchableOpacity>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="TikTok" style={styles.socialIconBtn} onPress={() => handleSocialLink('tiktok')}>
                  <Ionicons name="logo-tiktok" size={22} color={COLORS.primary} />
                </TouchableOpacity>
              </View>

              {/* Copyright text */}
              <View style={styles.footerBottom}>
                <Text style={styles.footerCopyright}>
                  © {new Date().getFullYear()} Alizay Baking. All rights reserved.
                </Text>
              </View>

              {/* Decorative background floral branch image */}
              <Image
                source={require('../../../assets/branch.png')}
                style={{
                  position: 'absolute',
                  right: -30,
                  bottom: -10,
                  width: 180,
                  height: 300,
                  opacity: 0.15,
                  transform: [{ rotate: '-15deg' }]
                }}
                resizeMode="contain"
              />
            </View>


            <View style={styles.footerSpace} />
          </>
        )}
      </ScrollView>

      {/* Add Review popup,close ,submit  */}
      <AddReviewModal
        visible={isAddReviewVisible}
        onClose={() => setIsAddReviewVisible(false)}
        onSubmit={handleAddReview}
      />

      {/* Full-screen popup to view the bakery logo larger when tapped */}
      <Modal visible={isLogoModalVisible} transparent animationType="fade" onRequestClose={() => setIsLogoModalVisible(false)}>
        <TouchableWithoutFeedback onPress={() => setIsLogoModalVisible(false)}>
          <View style={styles.logoModalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.logoModalContent}>
                <Image
                  source={require('../../../assets/logo.png')}
                  style={styles.fullScreenLogo}
                  resizeMode="contain"
                />
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" style={styles.closeLogoBtn} onPress={() => setIsLogoModalVisible(false)}>
                  <Ionicons name="close" size={32} color={COLORS.white} />
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
};

// CSS
// Home screen styles
const styles = StyleSheet.create({
  // Main screen layout and top header bar styles
  container: { flex: 1, backgroundColor: COLORS.white },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12, paddingTop: 50,
    backgroundColor: COLORS.white, borderBottomWidth: 1, borderBottomColor: COLORS.lightGray,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoImage: { width: 34, height: 34, borderRadius: 17, overflow: 'hidden', marginRight: 4 },
  appName: { fontSize: 20, fontWeight: 'bold', color: COLORS.black },
  headerRight: { flexDirection: 'row', gap: 12 },
  headerIcon: { position: 'relative', padding: 4 },
  cartBadge: {
    position: 'absolute', top: -2, right: -4, backgroundColor: COLORS.error,
    width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', zIndex: 10
  },
  cartBadgeText: { color: COLORS.white, fontSize: 10, fontWeight: 'bold' },
  // Search bar and search results header styles
  searchBar: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white,
    borderRadius: 16, height: 50, marginHorizontal: 16, marginTop: 12,
    paddingHorizontal: 16, gap: 12, borderWidth: 1, borderColor: '#f1f5f9',
    ...SHADOWS.medium
  },
  searchBarFocused: { borderColor: COLORS.primary, ...SHADOWS.light },
  searchInput: { flex: 1, fontSize: 15, color: COLORS.black, fontWeight: '500' },
  searchClearBtn: { padding: 4 },
  searchFilterBtn: { padding: 6, backgroundColor: 'rgba(255, 149, 0, 0.1)', borderRadius: 8 },
  searchResultsHeader: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  searchCountText: { fontSize: 14, fontWeight: 'bold', color: COLORS.gray },
  // Advance order notice card styles
  noticeCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(135, 206, 235, 0.15)',
    margin: 16, borderRadius: 8, padding: 12, overflow: 'hidden',
  },
  noticeBorder: { width: 3, height: '100%', backgroundColor: COLORS.primary, position: 'absolute', left: 0, top: 0, bottom: 0, borderTopLeftRadius: 8, borderBottomLeftRadius: 8 },
  noticeText: { fontSize: 12, color: COLORS.primaryDark, marginLeft: 8, flex: 1 },
  // Section spacing, lists, grids, and empty search styles
  sectionSpacing: { marginTop: 20 },
  horizontalList: { paddingHorizontal: 16 },
  categoryGrid: { paddingHorizontal: 8 },
  productGrid: { paddingHorizontal: 10 },
  searchResults: { paddingHorizontal: 10, paddingTop: 10 },
  emptySearch: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
  emptyEmoji: { fontSize: 50, marginBottom: 12 },
  emptyText: { fontSize: 18, fontWeight: 'bold', color: COLORS.black },
  emptySubtext: { fontSize: 14, color: COLORS.gray, marginTop: 4 },
  footerSpace: { height: 80 },
  // Custom Cake Order banner and price table styles
  customCakeBanner: {
    marginHorizontal: 16,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  customCakeGradient: {
    padding: 20,
  },
  customCakeContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  customCakeBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  customCakeBadgeText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  customCakeTitle: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 6,
    textShadowColor: 'rgba(0, 0, 0, 0.1)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  customCakeSubtitle: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 12,
    marginBottom: 16,
    lineHeight: 17,
  },
  miniPriceTable: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    gap: 6,
    width: '95%',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  miniPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceRowText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '600',
  },
  priceRowVal: {
    color: COLORS.accent || '#fed387',
    fontSize: 12,
    fontWeight: 'bold',
  },
  designBtn: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 22,
    alignSelf: 'flex-start',
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  designBtnText: {
    color: COLORS.primaryDark,
    fontWeight: 'bold',
    fontSize: 13,
  },
  customCakeEmoji: {
    fontSize: 75,
    opacity: 0.95,
    marginRight: -10,
  },
  // Bottom bakery footer and social buttons styles
  footerContainer: {
    backgroundColor: COLORS.white,
    padding: 24,
    marginTop: 40,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 3,
    borderColor: COLORS.primary,
    overflow: 'hidden',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  footerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  footerLogo: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  footerBrand: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.black,
    letterSpacing: 0.5,
  },
  footerDesc: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 22,
    marginBottom: 24,
    fontStyle: 'italic',
  },
  socialContainer: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
  },
  socialIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  footerBottom: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
    paddingTop: 16,
    alignItems: 'center',
  },
  footerCopyright: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  // Full-screen logo popup styles
  logoModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoModalContent: {
    width: SCREEN_WIDTH * 0.85,
    height: SCREEN_WIDTH * 0.85,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  fullScreenLogo: {
    width: '100%',
    height: '100%',
  },
  closeLogoBtn: {
    position: 'absolute',
    top: -40,
    right: -10,
    padding: 10,
  },
});

// Export HomeScreen component
export default HomeScreen;
