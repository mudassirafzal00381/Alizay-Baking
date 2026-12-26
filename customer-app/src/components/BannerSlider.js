// creates automatic promotional banner slider in the Alizay Baking app.
//  displays different promotional banners horizontally, automatically 
// moves to the next banner every 3 seconds
//  allows users to swipe banners manually. 
// Each banner displays an offer title or subtitle with gradient background.
//  Small dots below the banners show which banner is currently active.

// Imports
import React, { useRef, useState, useEffect } from 'react';
import { StyleSheet, View, Text, FlatList, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../constants/colors';

// Screen and banner card width
const { width: SCREEN_WIDTH } = Dimensions.get('window');
const BANNER_WIDTH = SCREEN_WIDTH - 32;

// Banner slider component
const BannerSlider = ({ banners = [] }) => {
  // List ref and active slide index
  const flatListRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);

  // Move to next banner every 3 seconds
  useEffect(() => {
    if (banners.length <= 1) return;

    const interval = setInterval(() => {
      setActiveIndex(prev => {
        const next = (prev + 1) % banners.length;
        flatListRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, 3000);

    return () => clearInterval(interval);
  }, [banners.length]);

  // Update active dot when user swipes manually
  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems.length > 0) {
      setActiveIndex(viewableItems[0].index || 0);
    }
  }).current;

  const viewConfig = useRef({ viewAreaCoveragePercentThreshold: 50 }).current;

  // Render one gradient offer banner card
  const renderBanner = ({ item }) => (
    <LinearGradient
      colors={[item.backgroundColor || COLORS.primary, '#E8F4FD']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.bannerCard}
    >
      <Text style={styles.bannerTitle}>{item.title}</Text>
      <Text style={styles.bannerSubtitle}>{item.subtitle}</Text>
    </LinearGradient>
  );

  // Slider and dots layout
  return (
    <View style={styles.container}>
      {/* Horizontal paging banner list */}
      <FlatList
        ref={flatListRef}
        data={banners}
        renderItem={renderBanner}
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
        {banners.map((_, index) => (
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

// Banner slider styles
const styles = StyleSheet.create({
  // Banner card styles
  container: {
    marginBottom: 8,
  },
  listContent: {
    paddingHorizontal: 16,
  },
  bannerCard: {
    width: BANNER_WIDTH,
    height: 160,
    borderRadius: 16,
    padding: 24,
    justifyContent: 'center',
    marginRight: 12,
  },
  bannerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.white,
    marginBottom: 6,
  },
  bannerSubtitle: {
    fontSize: 13,
    color: COLORS.white,
    opacity: 0.9,
  },
  // Dot indicator styles
  dotContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginHorizontal: 4,
  },
  dotActive: {
    backgroundColor: COLORS.primary,
    width: 20,
  },
  dotInactive: {
    backgroundColor: COLORS.lightGray,
  },
});

// Export slider
export default BannerSlider;
