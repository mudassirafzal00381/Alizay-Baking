// Home screen
// displays a photo slider that automatically changes images every 4seconds
//  Users can also swipe to view photos, and dots show the active image.

// Imports
import React, { useRef, useState, useEffect } from 'react';
import { StyleSheet, View, FlatList, Dimensions, Image, TouchableOpacity } from 'react-native';
import { COLORS } from '../constants/colors';

// Screen and photo card width
const { width: SCREEN_WIDTH } = Dimensions.get('window');
const BANNER_WIDTH = SCREEN_WIDTH - 32;

// Image gallery slider component
const ImageGallerySlider = ({ images = [] }) => {
  // List ref and active photo index
  const flatListRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);

  // Move to next photo every 4 seconds
  useEffect(() => {
    if (images.length <= 1) return;

    const interval = setInterval(() => {
      setActiveIndex(prev => {
        const next = (prev + 1) % images.length;
        flatListRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, 4000);

    return () => clearInterval(interval);
  }, [images.length]);

  // Update active dot when user swipes manually
  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems.length > 0) {
      setActiveIndex(viewableItems[0].index || 0);
    }
  }).current;

  const viewConfig = useRef({ viewAreaCoveragePercentThreshold: 50 }).current;

  // Render one full-width photo slide
  const renderImage = ({ item }) => (
    <View style={styles.imageCard}>
      <Image
        source={{ uri: item.imageUrl }}
        style={styles.image}
        resizeMode="cover"
      />
    </View>
  );

  // Hide slider when no photos exist
  if (!images || images.length === 0) return null;

  // Slider and dots layout
  return (
    <View style={styles.container}>
      {/* Horizontal paging photo list */}
      <FlatList
        ref={flatListRef}
        data={images}
        renderItem={renderImage}
        keyExtractor={item => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        snapToInterval={BANNER_WIDTH + 12}
        decelerationRate="fast"
        contentContainerStyle={styles.listContent}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewConfig}
        getItemLayout={(_, index) => ({
          length: BANNER_WIDTH + 12,
          offset: (BANNER_WIDTH + 12) * index,
          index,
        })}
      />

      {/* Slide dot indicators */}
      <View style={styles.dotContainer}>
        {images.map((_, index) => (
          <View
            key={index}
            style={[
              styles.dot,
              activeIndex === index ? styles.dotActive : styles.dotInactive,
            ]}
          />
        ))}
      </View>
    </View>
  );
};

// Gallery slider styles
const styles = StyleSheet.create({
  container: {
    marginTop: 4,
    marginBottom: 8,
  },
  listContent: {
    paddingHorizontal: 16,
  },
  imageCard: {
    width: BANNER_WIDTH,
    height: 220, // Tall gallery frame
    borderRadius: 16,
    marginRight: 12,
    overflow: 'hidden',
    backgroundColor: COLORS.lightGray,
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  dotContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginHorizontal: 3,
  },
  dotActive: {
    backgroundColor: COLORS.primary,
    width: 16,
  },
  dotInactive: {
    backgroundColor: COLORS.lightGray,
  },
});

// Export gallery slider
export default ImageGallerySlider;
