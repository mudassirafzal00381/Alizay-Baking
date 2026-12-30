import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setLogLevel, writeBatch } from 'firebase/firestore';

setLogLevel('silent'); // refused requests are expected here

// A "demo-" project can never reach a real Firebase project
export const createEnvironment = ({ project = 'demo-alizay-rules', change = (rules) => rules } = {}) => initializeTestEnvironment({
  projectId: project,
  firestore: { rules: change(readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8')) },
});

export const PEOPLE = ['visitor', 'noProfile', 'customer', 'other', 'blocked', 'staff', 'blockedStaff', 'owner', 'admin'];

export const databasesFor = (env) => Object.fromEntries(PEOPLE.map((name) => [
  name,
  (name === 'visitor' ? env.unauthenticatedContext() : env.authenticatedContext(name)).firestore(),
]));

export const orderFor = (userId, extra = {}) => ({
  userId, userName: 'Sara', userPhone: '03001234567', status: 'placed', isCustom: false,
  products: [{ productId: 'cake', productName: 'Cake', productPrice: 1000, quantity: 1 }],
  subtotal: 1000, deliveryFee: 150, totalAmount: 1150, paymentMethod: 'cod', ...extra,
});
export const requestFor = (userId, extra = {}) => ({ userId, userName: 'Sara', category: 'Cakes', status: 'pending_review', quotePrice: 0, ...extra });

const DOCS = {
  'users/customer': { uid: 'customer', name: 'Sara', isBlocked: false },
  'users/other': { uid: 'other', name: 'Ali', isBlocked: false },
  'users/blocked': { uid: 'blocked', name: 'Bad', isBlocked: true },
  'users/staff': { name: 'Sam', role: 'staff' },
  'users/blockedStaff': { name: 'Old staff', role: 'staff', isBlocked: true },
  'users/owner': { name: 'Olivia', role: 'owner' },
  'users/admin': { name: 'Older owner', role: 'admin' },
  'inventory/flour': { item: 'Flour', quantity: 5 },
  'portfolio/shown': { title: 'Cake', occasion: 'Eid', image: 'data:image/png;base64,AAAA', shown: true, ownWork: true },
  'portfolio/hidden': { title: 'Draft', occasion: '', image: '', shown: false },
  'orders/mine': orderFor('customer', { createdAt: new Date() }),
  'orders/baking': orderFor('customer', { status: 'baking', createdAt: new Date() }),
  'orders/blockedOrder': orderFor('blocked', { createdAt: new Date() }),
  'customOrders/request': requestFor('customer', { createdAt: new Date() }),
  'customOrders/numbered': requestFor('customer', { source: 'ios', orderNumber: 'AB-1005', createdAt: new Date() }),
  'chats/chat_customer': { userId: 'customer', userName: 'Sara', lastMessage: 'Hi', lastMessageTime: new Date() },
  'chats/chat_customer/messages/m1': { senderId: 'customer', text: 'Hi', timestamp: new Date() },
  'notifications/mine': { userId: 'customer', title: 'Confirmed', isRead: false },
  'notifications/all': { userId: 'all', title: 'Sale' },
  'notifications/forAdmin': { userId: 'admin', title: 'New request' },
  'reviews/shown': { userId: 'customer', productId: 'cake', rating: 5, isApproved: true, status: 'Approved' },
  'reviews/waiting': { userId: 'customer', productId: 'cake', rating: 1, isApproved: false, status: 'Pending' },
  'favorites/fav': { userId: 'customer', productId: 'cake' },
  ...Object.fromEntries(['products', 'categories', 'quick_actions', 'homeSliders', 'banners', 'settings', 'builderConfig']
    .map((name) => [`${name}/one`, { name: 'One', isActive: true, category: 'Cakes', featured: true, price: 1000 }])),
};

export const resetData = async (env) => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const batch = writeBatch(db); // one trip instead of one for every document
    Object.entries(DOCS).forEach(([path, data]) => batch.set(doc(db, path), data));
    await batch.commit();
  });
};
