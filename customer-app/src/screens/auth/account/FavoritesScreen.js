//   Wishlist ,back , products , add , no data message 
//   css
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useFavorites } from '../../../context/FavoritesContext';
import { getAllProducts } from '../../../firebase/productService';
import { PRODUCTS } from '../../../constants/dummyData';
import COLORS from '../../../constants/colors';
import { SIZES } from '../../../constants/theme';
import { Ionicons } from '@expo/vector-icons';
import ProductCard from '../../../components/ProductCard';
import EmptyState from '../../../components/EmptyState';
import SkeletonLoader from '../../../components/SkeletonLoader';
import { needsLogin } from '../../../components/LoginPrompt';


function FavoritesScreen() {
  // Navigation, favorites list, and states
  const navigation = useNavigation();
  const { favorites } = useFavorites();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Fetch all products on load
  useEffect(() => {
    const fetchAllProducts = async () => {
      try {
        const dbProducts = await getAllProducts();
        setProducts(dbProducts.length > 0 ? dbProducts : PRODUCTS);
      } catch (error) {
        console.error('Failed to load products in favorites screen:', error);
        setProducts(PRODUCTS);
      } finally {
        setLoading(false);
      }
    };

    fetchAllProducts();
  }, []);

  // Match products with saved favorites
  const favoriteProducts = products.filter(p => favorites.some(fav => fav.productId === p.id));

  // Open product details when tapped
  const handleProductPress = (product) => {
    if (product.category?.toLowerCase() === 'custom cakes') {
      navigation.navigate('CustomCakeBuilder');
    } else {
      navigation.navigate('ProductDetail', { product });
    }
  };

  // if product ,cake ,custom ,opendetails 
  // .navigate () jao
  const handleAddToCart = (product) => {
    if (product.category?.toLowerCase() === 'custom cakes') {
      navigation.navigate('CustomCakeBuilder');
    } else {
      navigation.navigate('ProductDetail', { product });
    }
  };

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
        <Text style={styles.headerTitle}>My Wishlist</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* tempaoray loading box */}
      {loading ? (
        <View style={styles.loaderContainer}>
          <View style={styles.skeletonRow}>
            <SkeletonLoader width="46%" height={200} borderRadius={16} style={{ margin: '2%' }} />
            <SkeletonLoader width="46%" height={200} borderRadius={16} style={{ margin: '2%' }} />
          </View>
          <View style={styles.skeletonRow}>
            <SkeletonLoader width="46%" height={200} borderRadius={16} style={{ margin: '2%' }} />
            <SkeletonLoader width="46%" height={200} borderRadius={16} style={{ margin: '2%' }} />
          </View>
        </View>
      ) : (
        // diplay product as cart ,open ,add 
        <FlatList
          data={favoriteProducts}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <ProductCard
              product={item}
              onPress={() => handleProductPress(item)}
              onAddToCart={() => handleAddToCart(item)}
            />
          )}
          // 2 col show 
          numColumns={2}
          // wishlistempty, display icon, message ,Browse 
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              icon="heart-outline"
              title="Your Wishlist is Empty"
              subtitle="Explore our cakes and save your favorites here!"
              buttonLabel="Browse Menu"
              // button takes the user to all products.
              onButtonPress={() => navigation.navigate('ProductList', { title: 'All Products' })}
            />
          }
        />
      )}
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
  loaderContainer: { padding: SIZES.spacingMd },
  skeletonRow: { flexDirection: 'row', justifyContent: 'space-between' },
  listContent: { paddingHorizontal: 10, paddingBottom: 30, paddingTop: 10 },
});

export default needsLogin(FavoritesScreen, { icon: 'heart-outline', title: 'My Wishlist', text: 'Log in to keep your favourite cakes in one place.' });
