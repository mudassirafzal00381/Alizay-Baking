// creates a Category Card in the Alizay Baking app. 
// displays bakery categories such as cakes, brownies and cookies
//  in small cards with their images or emojis and category names. 
// It automatically loads the correct local image or an online image,
//  adjusts the card width for a 3-column layout
//  allows customers to click a category to open it.title

// Imports
import { StyleSheet, Text, TouchableOpacity, Dimensions, Image, View } from 'react-native';
import { COLORS } from '../constants/colors';
import { SHADOWS } from '../constants/theme';

// Calculate 3-column card width
const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = (SCREEN_WIDTH / 3) - 16;

// Built-in local category photos
const localImages = {
  'pink_wedding_cake': require('../../assets/categories/pink_wedding_cake.png'),
  'tasty_brownie': require('../../assets/categories/tasty_brownie.png'),
  'anniversary_cake': require('../../assets/categories/anniversary_cake.png'),
  'vanilla_cake': require('../../assets/categories/vanilla_cake.png'),
  'baby_cake': require('../../assets/categories/baby_cake.png'),
  'chocolate_cake': require('../../assets/categories/chocolate_cake.png'),
  'red_velvet_cake': require('../../assets/categories/red_velvet_cake.png'),
  'cookies': require('../../assets/categories/cookies.png'),
  'custom_cake': require('../../assets/categories/custom_cake.png'),
};

// Match image name to local file or web URL
const getLocalImage = (imageStr) => {
  if (typeof imageStr !== 'string') return imageStr;
  for (const key of Object.keys(localImages)) {
    if (imageStr.includes(key)) return localImages[key];
  }
  return { uri: imageStr };
};

// Category card component
const CategoryCard = ({ category, onPress }) => {
  return (
    <TouchableOpacity
      style={[styles.card, SHADOWS.light]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      {/* Category photo or emoji fallback */}
      {category.image ? (
        <Image
          source={getLocalImage(category.image)}
          style={styles.image}
        />
      ) : (
        <Text style={styles.emoji}>{category.emoji || '🎂'}</Text>
      )}
      {/* Category title */}
      <Text style={styles.name}>{category.name}</Text>
    </TouchableOpacity>
  );
};

// Card styles
const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    minHeight: 90, // grows with large letters
    padding: 6,
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    margin: 4,
  },
  emoji: {
    fontSize: 32,
    marginBottom: 6,
  },
  image: {
    width: 40,
    height: 40,
    borderRadius: 8,
    marginBottom: 6,
  },
  name: {
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
    color: COLORS.black,
  },
});

// Export category card
export default CategoryCard;
