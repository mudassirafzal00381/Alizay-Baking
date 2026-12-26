// gets products, categories, featured products, banners,
//  customer reviews, quick actions, and home sliders from Firebase. 
// saves new customer reviews for admin approval.
// only w 
import { collection, getDocs, query, where, doc, getDoc, limit as fbLimit, orderBy, addDoc } from 'firebase/firestore';
import { db } from './config';

// Load all bakery products
export const getAllProducts = async () => {
  try {
    const querySnapshot = await getDocs(collection(db, 'products'));
    if (querySnapshot.empty) {
      return [];
    }
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error('Error fetching products:', error);
    return [];
  }
};

// Load products in one category
export const getProductsByCategory = async (category) => {
  try {
    const q = query(collection(db, 'products'), where('category', '==', category));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return [];
    }
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error('Error fetching products by category:', error);
    return [];
  }
};

// Load only featured products
export const getFeaturedProducts = async () => {
  try {
    const q = query(collection(db, 'products'), where('featured', '==', true));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return [];
    }
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error('Error fetching featured products:', error);
    return [];
  }
};

// Load one product by ID
export const getProductById = async (productId) => {
  try {
    const docRef = doc(db, 'products', productId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() };
    }
    return null;
  } catch (error) {
    console.error('Error fetching product by ID:', error);
    return null;
  }
};

// Load active home promo banners
export const getBanners = async () => {
  try {
    const q = query(collection(db, 'banners'), where('isActive', '==', true));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return [];
    }
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error('Error fetching banners:', error);
    return [];
  }
};

// Load approved customer reviews (default max 5)
export const getReviews = async (limitCount = 5) => {
  try {
    const q = query(
      collection(db, 'reviews'),
      where('isApproved', '==', true),
      fbLimit(limitCount)
    );
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) {
      return [];
    }
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error('Error fetching reviews:', error);
    return [];
  }
};

// Save a new customer review (waits for admin approval)
export const addReview = async (reviewData) => {
  try {
    const newReview = {
      ...reviewData,
      isApproved: false,
      status: 'Pending',
      createdAt: new Date(),
      userInitials: reviewData.userName?.trim() ? reviewData.userName.trim().substring(0, 2).toUpperCase() : 'U',
    };
    const docRef = await addDoc(collection(db, 'reviews'), newReview);
    return { success: true, id: docRef.id };
  } catch (error) {
    console.error('Error adding review:', error);
    return { success: false, error };
  }
};

// Load all product categories
export const getAllCategories = async () => {
  try {
    const querySnapshot = await getDocs(collection(db, 'categories'));
    if (querySnapshot.empty) {
      return [];
    }
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error('Error fetching categories:', error);
    return [];
  }
};

// Load all occasion quick actions
export const getAllQuickActions = async () => {
  try {
    const querySnapshot = await getDocs(collection(db, 'quick_actions'));
    if (querySnapshot.empty) {
      return [];
    }
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error('Error fetching quick actions:', error);
    return [];
  }
};

// Load home gallery sliders sorted newest first
export const getHomeSliders = async () => {
  try {
    // Fetch all sliders
    const querySnapshot = await getDocs(collection(db, 'homeSliders'));
    if (querySnapshot.empty) {
      return [];
    }
    const sliders = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    // Sort newest first locally
    return sliders.sort((a, b) => {
      const timeA = a.createdAt?.seconds || 0;
      const timeB = b.createdAt?.seconds || 0;
      return timeB - timeA;
    });
  } catch (error) {
    console.error('Error fetching home sliders:', error);
    return [];
  }
};
