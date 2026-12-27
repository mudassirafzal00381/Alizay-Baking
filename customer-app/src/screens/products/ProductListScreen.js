// 2-column grid 
// 3 line 
//  Category, Occasion, See ALL

// Imports
import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { COLORS } from '../../constants/colors';
import { CATEGORIES } from '../../constants/dummyData';
import { getAllProducts, getProductsByCategory, getAllCategories, getFeaturedProducts } from '../../firebase/productService';
import ProductCard from '../../components/ProductCard';
import { toNumber, getDiscount } from '../../utils/pricing';

//  3 LINE :Sort menu options
const SORT_OPTIONS = [
  { label: 'Default', value: 'default' },
  { label: 'Price: Low to High', value: 'price_asc' },
  { label: 'Price: High to Low', value: 'price_desc' },
  { label: 'Rating', value: 'rating' },
];

// Main product list screen
const ProductListScreen = () => {
  // Navigation and passed filter values
  const navigation = useNavigation();
  const route = useRoute();
  const { category, title, featuredOnly, occasion } = route.params || {};

  // Product list, loading, filter, and sort states
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [activeFilter, setActiveFilter] = useState(category || 'All');
  const [sortBy, setSortBy] = useState('default');
  const [showSort, setShowSort] = useState(false);
  const [dbCategories, setDbCategories] = useState(['All']);

  // Load active categories from Firebase
  useEffect(() => {
    const fetchCats = async () => {
      try {
        const data = await getAllCategories();
        const activeCats = data.length > 0
          ? data.filter(c => c.status === 'Active' || !c.status).map(c => c.name)
          : CATEGORIES.map(c => c.name);
        setDbCategories(['All', ...activeCats]);
      } catch (error) {
        console.error(error);
        setDbCategories(['All', ...CATEGORIES.map(c => c.name)]);
      }
    };
    fetchCats();
  }, []);

  // w  Loads products when the screen opens.
  useEffect(() => {
    loadProducts();
  }, [activeFilter]);

  // w Fetch products by featured, occasion, all, or category
  const loadProducts = async () => {
    setLoading(true);
    try {
      let data;
      // w  Show featured products only
      if (featuredOnly) {
        data = await getFeaturedProducts();
        if (activeFilter !== 'All') {
          data = data.filter(p => p.category === activeFilter);
        }
      } else {
        // w Filter products by occasion keyword
        if (occasion) {
          const allProds = await getAllProducts();
          const keyword = occasion.toLowerCase().replace('cakes', '').replace('cake', '').trim();
          data = allProds.filter(p =>
            (p.occasion && p.occasion.toLowerCase().trim() === occasion.toLowerCase().trim()) ||
            // An occasion called just "Cakes" leaves no keyword, which would match everything
            (keyword && (
              p.name?.toLowerCase().includes(keyword) ||
              p.description?.toLowerCase().includes(keyword) ||
              p.category?.toLowerCase().includes(keyword)
            ))
          );
          // w Show all products
        } else if (activeFilter === 'All') {
          data = await getAllProducts();
        } else {
          // Filter products by selected category
          const allProds = await getAllProducts();
          const targetCategory = activeFilter.toLowerCase().trim();
          data = allProds.filter(p =>
            p.category?.toLowerCase().trim() === targetCategory ||
            p.category?.toLowerCase().includes(targetCategory)
          );
        }
      }
      setProducts(data);
      // Nothing found: is this shelf empty, or could the menu not be loaded at all?
      setLoadFailed(data.length === 0 && (await getAllProducts()).length === 0);
    } catch (error) {
      console.error('Error loading products:', error);
    } finally {
      setLoading(false);
    }
  };

  // Sort by the price the customer pays (after discount) or by rating
  const finalPrice = (p) => toNumber(p.price) * (1 - getDiscount(p.discount) / 100);
  const sortedProducts = [...products].sort((a, b) => {
    switch (sortBy) {
      case 'price_asc': return finalPrice(a) - finalPrice(b);
      case 'price_desc': return finalPrice(b) - finalPrice(a);
      case 'rating': return toNumber(b.rating) - toNumber(a.rating);
      default: return 0;
    }
  });

  // w Open Custom Cake Builder or Product Detail
  const handleProductPress = (product) => {
    if (product.category?.toLowerCase() === 'custom cakes') {
      navigation.navigate('CustomCakeBuilder');
    } else {
      navigation.navigate('ProductDetail', { product });
    }
  };

  // Main screen UI
  return (
    <View style={styles.container}>
      {/* Top bar with Back, Title, and Sort icon */}
      <View style={styles.header}>
        {/* u  Back button */}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.black} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{title || 'Products'}</Text>
        {/* u Show or hide sort menu */}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Sort" onPress={() => setShowSort(!showSort)} style={styles.filterBtn}>
          <Ionicons name="filter" size={20} color={COLORS.black} />
        </TouchableOpacity>
      </View>

      {/* Sort options dropdown */}
      {showSort && (
        <View style={styles.sortDropdown}>
          {SORT_OPTIONS.map(option => (
            <TouchableOpacity
              key={option.value}
              style={[styles.sortOption, sortBy === option.value && styles.sortOptionActive]}
              onPress={() => { setSortBy(option.value); setShowSort(false); }}
            >
              <Text style={[styles.sortOptionText, sortBy === option.value && styles.sortOptionTextActive]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}



      {/* Loading spinner, 2-column product grid, or empty message */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : sortedProducts.length > 0 ? (
        <FlatList
          data={sortedProducts}
          renderItem={({ item }) => (
            <ProductCard
              product={item}
              onPress={() => handleProductPress(item)}
              onAddToCart={() => handleProductPress(item)}
            />
          )}
          keyExtractor={item => item.id}
          numColumns={2}
          contentContainerStyle={styles.productGrid}
          showsVerticalScrollIndicator={false}
        />
      ) : (
        // NO DATA MESSAGE 
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>{loadFailed ? '📡' : '🧁'}</Text>
          <Text style={styles.emptyText}>{loadFailed ? 'The menu could not be loaded' : 'Coming Soon!'}</Text>
          <Text style={styles.emptySubtext}>{loadFailed ? 'Please check your internet and try again.' : 'We are creating delicious new things for you...'}</Text>
          {loadFailed && (
            <TouchableOpacity style={styles.retryBtn} onPress={loadProducts}>
              <Text style={styles.retryText}>Try Again</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
};

// CSS
// Screen styles
const styles = StyleSheet.create({
  // Layout and header styles
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.black,
  },
  filterBtn: {
    padding: 4,
  },
  // Sort dropdown styles
  sortDropdown: {
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  sortOption: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 4,
  },
  sortOptionActive: {
    backgroundColor: 'rgba(135, 206, 235, 0.15)',
  },
  sortOptionText: {
    fontSize: 14,
    color: COLORS.gray,
  },
  sortOptionTextActive: {
    color: COLORS.primaryDark,
    fontWeight: 'bold',
  },
  // Filter pills styles
  filterBar: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  pill: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 25,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginRight: 10,
  },
  pillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  pillText: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
  },
  pillTextActive: {
    color: COLORS.white,
    fontWeight: 'bold',
  },
  // Product grid and loading styles
  productGrid: {
    paddingHorizontal: 10,
    paddingBottom: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  retryBtn: { marginTop: 24, backgroundColor: COLORS.primary, borderRadius: 999, paddingHorizontal: 32, paddingVertical: 14 },
  retryText: { color: COLORS.white, fontWeight: 'bold', fontSize: 16 },
  // Empty state styles
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
    backgroundColor: '#fffcf9', // elegant background for empty state
  },
  emptyEmoji: {
    fontSize: 60,
    marginBottom: 16,
    textShadowColor: 'rgba(219, 112, 147, 0.2)', // COLORS.primary glow
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 10,
  },
  emptyText: {
    fontSize: 24,
    color: COLORS.primaryDark,
    fontWeight: '900',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 24,
    fontStyle: 'italic',
  },
});

// Export screen
export default ProductListScreen;
