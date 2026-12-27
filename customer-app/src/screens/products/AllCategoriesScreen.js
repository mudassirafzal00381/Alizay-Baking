//  Home screen - AFTER CLICK  See All  Shop by Category
//  (Shows all cake and bakery categories in a 3-column grid)


import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';
import CategoryCard from '../../components/CategoryCard';
import { CATEGORIES } from '../../constants/dummyData';
import { getAllCategories } from '../../firebase/productService';


const AllCategoriesScreen = () => {
  // Navigation hook, list of loaded categories, and loading spinner state
  const navigation = useNavigation();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Load active categories from Firebase when this screen opens
  useEffect(() => {
    const loadCats = async () => {
      try {
        // Fetch categories from Firestore and keep only active ones (or use default list)
        const data = await getAllCategories();
        setCategories(data.length > 0 ? data.filter(c => c.status === 'Active' || !c.status) : CATEGORIES);
      } catch (e) {
        setCategories(CATEGORIES);
      } finally {
        setLoading(false);
      }
    };
    loadCats();
  }, []);

  // if category custom ,open custom otherwise product list 
  const handleCategoryPress = (category) => {
    if ((category.name || '').toLowerCase().includes('custom')) {
      navigation.navigate('CustomCakeBuilder', { initialCategory: category });
    } else {
      navigation.navigate('ProductList', { category: category.name, title: category.name });
    }
  };

  // UI
  // TEXT
  // Main All Categories screen layout
  return (
    <View style={styles.container}>
      {/* Top header bar with Back button and "All Categories" title */}
      <View style={styles.header}>
        {/* Go back to Home screen */}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={COLORS.black} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>All Categories</Text>
        {/* Empty spacer to keep title centered */}
        <View style={{ width: 24 }} />
      </View>

      {/* Show loading spinner while fetching,
       then display categories in a 3-column grid */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={categories}
          renderItem={({ item }) => <CategoryCard category={item} onPress={() => handleCategoryPress(item)} />}
          keyExtractor={item => item.id || item.name}
          numColumns={3}
          contentContainerStyle={styles.categoryGrid}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
};

// CSS
// All Categories screen styles
const styles = StyleSheet.create({
  // Main screen layout and top header bar styles
  container: { flex: 1, backgroundColor: COLORS.white },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingTop: 50, paddingBottom: 16,
    backgroundColor: COLORS.white, borderBottomWidth: 1, borderBottomColor: COLORS.lightGray,
  },
  backButton: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.black },
  // 3-column grid spacing and centered loading spinner styles
  categoryGrid: { paddingHorizontal: 8, paddingTop: 16, paddingBottom: 40 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});

// Export AllCategoriesScreen component
export default AllCategoriesScreen;
