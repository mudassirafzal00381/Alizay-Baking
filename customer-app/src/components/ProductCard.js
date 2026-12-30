// shows the product picture, name, price, and discount.
//  Customers can add products to their cart, view details
// mark them as favorites.

// Imports
import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Dimensions, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';
import { SHADOWS } from '../constants/theme';
import { useFavorites } from '../context/FavoritesContext';
import { toNumber, getDiscount } from '../utils/pricing';
import { photoSource } from '../utils/productPhoto';
import { perUnit } from '../utils/units';
import { isInStock } from '../utils/stock';

// Calculate 2-column card width
const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = (SCREEN_WIDTH / 2) - 24;

// Product card component
const ProductCard = ({ product, onPress, onAddToCart }) => {
  // Favorites check and toggle helpers
  const { isFavorited, toggleFavorite } = useFavorites();
  // Calculate price after discount
  const price = toNumber(product.price);
  const discount = getDiscount(product.discount);
  const discountedPrice = Math.round(price * (1 - discount / 100));
  const available = isInStock(product);

  // Format price in Rs. (or "Price on Request")
  const formatPrice = (amount) => {
    if (amount === 0) return 'Price on Request';
    return `Rs. ${amount.toLocaleString()} ${perUnit(product)}`;
  };

  // Product card layout
  return (
    <TouchableOpacity
      style={[styles.card, SHADOWS.light]}
      onPress={onPress}
      activeOpacity={0.9}
    >
      {/* Product photo with badges and heart button */}
      <View style={styles.imageArea}>
        {/* Online URL or local photo or cake emoji */}
        {photoSource(product.image) ? (
          <Image
            source={photoSource(product.image)}
            style={styles.image}
            resizeMode="cover"
          />
        ) : (
          <><Text style={styles.imageEmoji}>🎂</Text><Text style={styles.noPhoto}>Photo coming soon</Text></>
        )}

        {/* Red discount percentage tag */}
        {discount > 0 && (
          <View style={styles.discountBadge}>
            <Text style={styles.discountText}>{discount}% OFF</Text>
          </View>
        )}

        {/* Featured star tag */}
        {product.featured === true && (
          <View style={styles.featuredBadge}>
            <Text style={styles.featuredText}>⭐ Featured</Text>
          </View>
        )}

        {/* Favorite heart toggle button */}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={isFavorited(product.id) ? 'Remove from favorites' : 'Add to favorites'}
          style={styles.favBtn}
          onPress={(e) => {
            e.stopPropagation && e.stopPropagation();
            toggleFavorite(product.id);
          }}
          activeOpacity={0.7}
        >
          <Ionicons
            name={isFavorited(product.id) ? "heart" : "heart-outline"}
            size={15}
            color={COLORS.error}
          />
        </TouchableOpacity>
      </View>

      {/* Name, price, and Add button */}
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={2}>{product.name}</Text>

        {/* Old and new price row */}
        <View style={styles.priceRow}>
          {discount > 0 ? (
            <>
              <Text style={styles.originalPrice}>{formatPrice(price)}</Text>
              <Text style={styles.discountedPrice}>{formatPrice(discountedPrice)}</Text>
            </>
          ) : (
            <Text style={styles.discountedPrice}>{formatPrice(price)}</Text>
          )}
        </View>

        {/* Add to cart button */}
        <TouchableOpacity
          style={[styles.addBtn, !available && { backgroundColor: COLORS.gray }]}
          disabled={!available}
          onPress={(e) => {
            e.stopPropagation && e.stopPropagation();
            onAddToCart && onAddToCart(product);
          }}
        >
          <Ionicons name="cart-outline" size={14} color={COLORS.white} />
          <Text style={styles.addBtnText}>{available ? 'Add' : 'Out of Stock'}</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
};

// Product card styles
const styles = StyleSheet.create({
  // Card box and top photo styles
  card: {
    width: CARD_WIDTH,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    overflow: 'hidden',
    margin: 6,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  imageArea: {
    height: 140,
    backgroundColor: '#E8F4FD',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imageEmoji: {
    fontSize: 50,
  },
  noPhoto: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark, marginTop: 4 },
  // Discount and featured badge styles
  discountBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: COLORS.error,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  discountText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: 'bold',
  },
  featuredBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  featuredText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: 'bold',
  },
  // Text, price, rating, and Add button styles
  info: {
    padding: 10,
  },
  name: {
    fontSize: 13,
    fontWeight: 'bold',
    color: COLORS.black,
    marginBottom: 4,
    minHeight: 34,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  originalPrice: {
    fontSize: 11,
    color: COLORS.gray,
    textDecorationLine: 'line-through',
  },
  discountedPrice: {
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
  },
  addBtn: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addBtnText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: 'bold',
  },
  // Floating favorite heart button style
  favBtn: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
});

// Export product card
export default ProductCard;
