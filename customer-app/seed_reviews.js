require('./seed_guard'); // stops here: this script deletes and rewrites live data
const { initializeApp } = require('firebase/app');
const { getFirestore, collection, addDoc, getDocs, doc, deleteDoc } = require('firebase/firestore');

const firebaseConfig = {
  apiKey: "AIzaSyBvYSQlx1v0gv58WenX44sLskITr44CkqQ",
  authDomain: "alizay-baking.firebaseapp.com",
  projectId: "alizay-baking",
  storageBucket: "alizay-baking.firebasestorage.app",
  messagingSenderId: "248332314974",
  appId: "1:248332314974:web:54463403be70bca228c7cf",
  measurementId: "G-3EQHW15VNV"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const reviewsData = [
  {
    userName: 'Zainab Riaz (Muzaffargarh)',
    userInitials: 'ZR',
    rating: 5,
    comment: "I ordered the Chocolate Rose Truffle Cake for my daughter's birthday in Muzaffargarh. It was so fresh, soft, and extremely beautiful! Highly recommended! 🎂",
    targetProductName: 'Chocolate Rose Truffle Cake',
    date: 'Today',
    isApproved: true
  },
  {
    userName: 'Kamran Sheikh (Muzaffargarh)',
    userInitials: 'KS',
    rating: 5,
    comment: "Perfect delivery service in Muzaffargarh! The Gourmet Rose Velvet Cupcakes were delivered safely and tasted absolutely heavenly. 🧁",
    targetProductName: 'Gourmet Rose Velvet Cupcakes',
    date: '1 day ago',
    isApproved: true
  },
  {
    userName: 'Amna Malik (Muzaffargarh)',
    userInitials: 'AM',
    rating: 5,
    comment: "The Gold Dust Pink Glazed Donuts are my absolute favorite! They look so cute and taste amazing. Thank you Alizay Baking for bringing premium quality to Muzaffargarh! 💖",
    targetProductName: 'Gold Dust Pink Glazed Donuts',
    date: '2 days ago',
    isApproved: true
  },
  {
    userName: 'Dr. Asif (Muzaffargarh)',
    userInitials: 'DA',
    rating: 5,
    comment: "Excellent wedding cake! Ordered the Rose & Gold Wedding Cake for a family event in Muzaffargarh and everyone was stunned by the details and taste. 💍",
    targetProductName: 'Rose & Gold Tiered Wedding Cake',
    date: '3 days ago',
    isApproved: true
  },
  {
    userName: 'Sobia Khan (Muzaffargarh)',
    userInitials: 'SK',
    rating: 5,
    comment: "Alizay Baking has the best customer support! The swirled marble cake was so soft, and they delivered it right on time in Muzaffargarh. Will definitely order again! 🍰",
    targetProductName: 'Classic Swirled Marble Cake',
    date: '4 days ago',
    isApproved: true
  }
];

async function seedReviews() {
  try {
    console.log('Fetching products to link reviews...');
    const prodColRef = collection(db, 'products');
    const prodSnap = await getDocs(prodColRef);
    const productsMap = {};
    prodSnap.forEach(docSnap => {
      const data = docSnap.data();
      productsMap[data.name] = docSnap.id;
    });

    console.log('Clearing existing reviews from Firestore...');
    const revColRef = collection(db, 'reviews');
    const revSnap = await getDocs(revColRef);
    for (const docSnap of revSnap.docs) {
      console.log(`Deleting existing review from: ${docSnap.data().userName}`);
      await deleteDoc(doc(db, 'reviews', docSnap.id));
    }

    console.log('Seeding new reviews from Muzaffargarh...');
    for (const rev of reviewsData) {
      const matchedProductId = productsMap[rev.targetProductName];
      if (!matchedProductId) {
        console.warn(`Warning: Could not find matching product for review: "${rev.targetProductName}"`);
      }

      const newReview = {
        userName: rev.userName,
        userInitials: rev.userInitials,
        rating: rev.rating,
        comment: rev.comment,
        productName: rev.targetProductName,
        productId: matchedProductId || '',
        date: rev.date,
        isApproved: rev.isApproved,
        createdAt: new Date()
      };

      const docRef = await addDoc(revColRef, newReview);
      console.log(`Successfully added review from: "${rev.userName}" with ID: ${docRef.id}`);
    }

    console.log('Reviews seeding completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Seeding reviews failed:', error);
    process.exit(1);
  }
}

seedReviews();
