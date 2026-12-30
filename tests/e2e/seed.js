// Example data for the page crawler. Nothing here touches the real Firebase project.
import { addAccount, seed, signInAs } from '../fakes/store.js';

const ago = (days) => new Date(Date.now() - days * 86400000);
const day = (offset) => { const d = ago(-offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const cakeLine = { cartItemId: 'c1', productId: 'cake', productName: 'Truffle Cake', productCategory: 'Birthday Cakes', productPrice: 1000, sizeMultiplier: 2, isCake: true, quantity: 1, discount: 0, customization: { size: '2lb', message: 'Happy Birthday', designImageUrl: PIXEL } };
const order = (status, extra = {}) => ({
  userId: 'customer', userName: 'Sara Khan', userPhone: '03001234567', userEmail: 'sara@example.test', status,
  products: [cakeLine], subtotal: 2000, deliveryFee: 150, totalAmount: 2150, paymentMethod: 'cod', fulfillmentType: 'delivery',
  deliveryAddress: 'House 1', deliveryCity: 'Lahore', deliveryDate: day(2), deliveryTime: '5 PM', createdAt: ago(1), ...extra,
});
export const PRODUCT = { id: 'cake', name: 'Truffle Cake', category: 'Birthday Cakes', price: 1000, discount: 10, stock: 99, isAvailable: true, featured: true, isFeatured: true, image: PIXEL, description: 'Chocolate', occasion: 'Birthday',
  leadHours: 6, ingredients: 'Flour, sugar, cocoa, milk', allergens: ['Milk', 'Wheat (gluten)'], eggless: true, halal: true };

const { id: _id, ...cake } = PRODUCT;
export const DOCS = {
  'users/customer': { uid: 'customer', name: 'Sara Khan', email: 'sara@example.test', phone: '03001234567', address: 'House 1', createdAt: ago(20) },
  'users/older': { displayName: 'Older Account' },
  'users/owner': { name: 'Olivia Owner', email: 'owner@example.test', role: 'owner', createdAt: ago(100) },
  'users/staff': { name: 'Sam Staff', email: 'staff@example.test', role: 'staff', createdAt: ago(50) },
  'categories/c1': { name: 'Birthday Cakes', emoji: '🎂', status: 'Active' },
  'categories/c2': { name: 'Cookies', emoji: '🍪', status: 'Active', image: PIXEL },
  'categories/c3': { name: 'Old', status: 'Inactive' },
  'products/cake': cake,
  'products/cookie': { name: 'Choco Cookie', category: 'Cookies', price: 200, stock: 0 },
  'products/bare': { name: 'Plain Cookie', category: 'Cookies', price: 90 },
  'quick_actions/q1': { label: 'Birthday', emoji: '🎉', category: 'Birthday Cakes', status: 'Active' },
  'homeSliders/s1': { image: PIXEL, createdAt: ago(3) },
  'builderConfig/cookies': { categoryName: 'Cookies', fields: [{ name: 'Flavor', type: 'select', options: 'Choco, Oat' }] },
  'settings/global': { storeName: 'Alizay Baking', email: 'shop@example.test', phone: '03001234567', whatsapp: '03001234567', instagram: 'https://instagram.com/example', facebook: 'https://facebook.com/example', paymentAccounts: 'Example Bank, Alizay Baking, PK00EXAM0000000000000001\nJazzCash, Alizay Baking, 0300-0000000', advancePercent: 50, advanceFrom: 3000, advanceForCustom: true,
    deliveryZones: [{ name: 'Area One', fee: 150, freeAbove: 3000 }, { name: 'Area Two', fee: 300, freeAbove: 0 }], customLeadHours: 24,
    deliverySlots: [{ from: '10:00', to: '13:00', limit: 5 }, { from: '13:00', to: '16:00', limit: 5 }, { from: '16:00', to: '19:00', limit: 0 }] },
  'inventory/i1': { item: 'Flour', quantity: '5 kg', threshold: '10 kg' },
  'inventory/i2': { item: 'Eggs', quantity: 30, threshold: 12 },
  'orders/order0001aaaa': order('placed'), // from before Stage 2
  'orders/order0011aaaa': order('placed', { source: 'website', orderNumber: 'AB-1001', createdAt: ago(0.1), appVersion: '1.0.0', campaign: { source: 'instagram', campaign: 'eid' }, lastChange: 'created',
    deliveryArea: 'Area One', landmark: 'Opposite the school', mapLink: 'https://maps.app.goo.gl/Example1', slot: '10:00-13:00', deliveryTime: '10:00 AM - 1:00 PM', whatsappUpdates: true }),
  'orders/order0011aaaa/history/created': { action: 'created', from: '', to: 'placed', by: 'customer', byName: 'Sara Khan', at: ago(0.1) },
  'orders/order0012aaaa': order('delivered', { source: 'android', orderNumber: 'AB-1002' }),
  'orders/order0013aaaa': order('cancelled', { source: 'ios', orderNumber: 'AB-1003', advancePaid: 1000, moneyHeld: 1000, refunded: 500 }),
  'orders/order0014aaaa': order('confirmed', { source: 'admin', channel: 'whatsapp', orderNumber: 'AB-1004', userId: 'guest' }),
  'orders/order0015aaaa': order('delivered', { source: 'admin', channel: 'phone', orderNumber: 'AB-1005', userId: 'guest' }),
  'orders/order0016aaaa': order('baking', { source: 'admin', channel: 'walk_in', orderNumber: 'AB-1006', userId: 'guest', userPhone: '' }),
  'orders/order0017aaaa': order('placed', { source: 'unverified', claimedPlatform: 'android', orderNumber: 'AB-1007' }),
  'orders/order0013aaaa/payments/p1': { type: 'payment', orderNumber: 'AB-1003', amount: 1500, method: 'raast', reference: 'RAAST0001', by: 'staff', byName: 'Sam Staff', at: ago(1) },
  'orders/order0013aaaa/payments/p2': { type: 'refund', orderNumber: 'AB-1003', amount: 500, method: 'raast', reference: 'RAAST0002', reason: 'Cancelled in time', by: 'owner', byName: 'Olivia Owner', at: ago(0.5) },
  [`visitCounts/${day(0)}`]: { total: 60, website_visit: 40, android_visit: 20, website_product: 25, website_cart: 9, website_checkout: 6, instagram_visit: 22, box_visit: 5, direct_visit: 33 },
  'counters/orders': { next: 1009 },
  'orders/order0002aaaa': order('waiting_for_approval', { deliveryDate: day(0) }),
  'orders/order0003aaaa': order('delivered', { createdAt: ago(3) }),
  'orders/order0004aaaa': order('cancelled', { createdAt: ago(4) }),
  'orders/order0005aaaa': { userId: 'customer', status: 'baking', totalAmount: 300 }, // incomplete older order
  'orders/order0006aaaa': order('confirmed', { totalMismatch: true, expectedTotal: 9000, fulfillmentType: 'pickup' }),
  'customOrders/req0001aaaa': { userId: 'customer', userName: 'Sara Khan', userPhone: '03001234567', category: 'Birthday Cakes', dynamicOptions: { Flavor: 'Vanilla' }, designImageUrl: PIXEL, status: 'pending_review', quotePrice: 0, deliveryDate: day(3), createdAt: ago(1) },
  'customOrders/req0002aaaa': { userId: 'customer', userName: 'Sara Khan', status: 'quote_sent', source: 'ios', orderNumber: 'AB-1008', quotePrice: 4000, createdAt: ago(2) },
  'chats/chat_customer': { userId: 'customer', userName: 'Sara Khan', lastMessage: 'Hello', lastMessageTime: ago(0), adminUnread: 1, userUnread: 1 },
  'chats/chat_customer/messages/m1': { senderId: 'customer', senderName: 'Sara Khan', text: 'Hello', timestamp: ago(1), messageType: 'text' },
  'chats/chat_customer/messages/m2': { senderId: 'customer', text: 'New request', messageType: 'custom_order', customCakeId: 'req0001aaaa', imageUrl: PIXEL, timestamp: ago(0.5) },
  'chats/chat_customer/messages/m3': { senderId: 'admin', senderName: 'Alizay Baking', text: 'Welcome', timestamp: ago(0.4), messageType: 'text' },
  'notifications/n1': { userId: 'customer', title: 'Order confirmed', body: 'Your order was confirmed', type: 'order', orderId: 'order0001aaaa', isRead: false, createdAt: ago(0) },
  'notifications/n2': { userId: 'all', title: 'Sale', body: 'Everything 10% off', type: 'promo', createdAt: ago(1) },
  'reviews/r1': { userId: 'customer', userName: 'Sara Khan', productId: 'cake', productName: 'Truffle Cake', rating: 5, comment: 'Great', isApproved: true, status: 'Approved', createdAt: ago(5) },
  'reviews/r2': { userId: 'customer', userName: 'Sara Khan', rating: 4, comment: 'Good', isApproved: false },
  'reviews/r3': { userName: 'Hina', comment: 'Lovely', occasion: 'Eid', source: 'Google', sourceLink: 'https://g.page/example', image: PIXEL, hasPhoto: true, customerAgreed: true, addedBy: 'owner', isApproved: false, status: 'Pending', createdAt: ago(1) },
  'portfolio/w1': { title: 'Rose cake', occasion: 'Birthday', pounds: 3, serves: 15, price: 4500, tiers: 1, flavour: 'Vanilla', atEvent: true, ownWork: true, shown: true, image: PIXEL, createdAt: ago(3) },
  'portfolio/w2': { title: 'Draft', occasion: '', shown: false, ownWork: false, image: '', createdAt: ago(2) },
  'users/customer/addresses/a1': { fullName: 'Sara Khan', phone: '03001234567', address: 'House 1', city: 'Lahore', createdAt: ago(2) },
  'favorites/f1': { userId: 'customer', productId: 'cake', createdAt: ago(2) },
};

// The crawler chooses who is signed in with sessionStorage
export const start = () => {
  seed(DOCS);
  addAccount('owner@example.test', 'pass1234', 'owner');
  const uid = sessionStorage.getItem('crawl:user');
  if (uid) signInAs(uid);
};
export { cakeLine };
