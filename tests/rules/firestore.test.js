// Who may do what in the database, checked by the real Firestore rules engine.
import { describe, it } from 'vitest';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, increment, orderBy, query, arrayUnion, serverTimestamp, setDoc, updateDoc, where,
} from 'firebase/firestore';
import { PEOPLE } from './helpers.js';
import { OWNERS, TEAM, setUp } from './people.js';

const { all, allowed, as, at, onlyFor, refused, shared } = setUp('demo-alizay-rules');

describe('menu and settings', () => {
  describe.each(['products', 'categories', 'quick_actions', 'homeSliders', 'banners', 'settings', 'builderConfig'])('%s', (name) => {
    onlyFor('read', PEOPLE, (db) => all(db, name));
    onlyFor('add', OWNERS, (db) => addDoc(collection(db, name), { name: 'New' }));
    onlyFor('change', OWNERS, (db) => updateDoc(doc(db, name, 'one'), { price: 1 }));
    onlyFor('delete', OWNERS, (db) => deleteDoc(doc(db, name, 'one')));
  });
});

describe('inventory', () => {
  onlyFor('read', TEAM, (db) => all(db, 'inventory'));
  onlyFor('add', TEAM, (db) => addDoc(collection(db, 'inventory'), { item: 'Eggs' }));
  onlyFor('change', TEAM, (db) => updateDoc(doc(db, 'inventory/flour'), { quantity: 4 }));
  onlyFor('delete', OWNERS, (db) => deleteDoc(doc(db, 'inventory/flour')));
});

describe('accounts and roles', () => {
  onlyFor('read one customer', ['customer', ...TEAM], (db) => getDoc(doc(db, 'users/customer')));
  onlyFor('list everyone', TEAM, (db) => all(db, 'users'));
  const signed = (person) => ({ accessChangedBy: person, accessChangedAt: serverTimestamp() });
  onlyFor('make someone Staff', OWNERS, (db, person) => updateDoc(doc(db, 'users/other'), { role: 'staff', ...signed(person) }));
  onlyFor('block someone', OWNERS, (db, person) => updateDoc(doc(db, 'users/other'), { isBlocked: true, ...signed(person) }));
  onlyFor('delete an account', OWNERS, (db) => deleteDoc(doc(db, 'users/other')));

  const profile = { uid: 'noProfile', name: 'New', email: 'new@example.test', phone: '03001234567', address: '', isBlocked: false };
  allowed('register', () => setDoc(doc(shared.env.authenticatedContext('noProfile', { email: profile.email }).firestore(), 'users/noProfile'), { ...profile, createdAt: serverTimestamp() }));
  refused('register as Owner', () => setDoc(at('noProfile', 'users/noProfile'), { ...profile, role: 'owner' }));
  refused('register for somebody else', () => setDoc(at('noProfile', 'users/victim'), profile));
  allowed('change own name and phone', () => setDoc(at('customer', 'users/customer'), { name: 'Sara K', phone: '03007654321' }, { merge: true }));
  allowed('save own push token, order count and read offers', async () => {
    await updateDoc(at('customer', 'users/customer'), { pushToken: 'token', orderCount: increment(1) });
    await setDoc(at('customer', 'users/customer'), { readBroadcasts: arrayUnion('all') }, { merge: true });
  });
  refused('make yourself Owner', () => updateDoc(at('customer', 'users/customer'), { role: 'owner' }));
  refused('Staff makes itself Owner', () => updateDoc(at('staff', 'users/staff'), { role: 'owner' }));
  refused('unblock yourself', () => updateDoc(at('blocked', 'users/blocked'), { isBlocked: false }));
  refused('replace the whole profile to lose the block', () => setDoc(at('blocked', 'users/blocked'), { name: 'Clean' }));

  // the admin panel ignores capitals and spaces in a role, so the rules must too
  it.each(['Owner', ' owner ', 'ADMIN'])('the role "%s" works as Owner', async (role) => {
    await shared.env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), 'users/other'), { role }));
    await assertSucceeds(updateDoc(at('other', 'settings/one'), { name: 'Shop' }));
  });
  it('a role that is not text gives no access', async () => {
    await shared.env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), 'users/other'), { role: true }));
    await assertFails(getDoc(at('other', 'inventory/flour')));
  });
});

describe('chat', () => {
  onlyFor('read one chat', ['customer', ...TEAM], (db) => getDoc(doc(db, 'chats/chat_customer')));
  onlyFor('read the messages', ['customer', ...TEAM], (db) => getDocs(query(collection(db, 'chats/chat_customer/messages'), orderBy('timestamp', 'asc'))));
  onlyFor('list all chats', TEAM, (db) => getDocs(query(collection(db, 'chats'), orderBy('lastMessageTime', 'desc'))));
  onlyFor('delete a chat', OWNERS, (db) => deleteDoc(doc(db, 'chats/chat_customer')));
  onlyFor('delete a message', TEAM, (db) => deleteDoc(doc(db, 'chats/chat_customer/messages/m1')));
  onlyFor('write as the bakery', TEAM, (db) => addDoc(collection(db, 'chats/chat_customer/messages'), { senderId: 'admin', text: 'Your price is 4000' }));

  const WELCOME = "Welcome 😊 Thank you for your trust. We're here to help you anytime!";
  const message = (person, data, chat = person) => addDoc(collection(as[person], `chats/chat_${chat}/messages`), { imageUrl: null, isRead: false, timestamp: serverTimestamp(), ...data });
  allowed('open a new chat with the welcome message', async () => {
    await getDoc(at('other', 'chats/chat_other'));
    await setDoc(at('other', 'chats/chat_other'), { userId: 'other', userName: 'Ali', lastMessage: WELCOME, adminUnread: 0, userUnread: 1 });
    await message('other', { senderId: 'admin', senderName: 'Alizay Baking', text: WELCOME, imageUrl: null, messageType: 'text', timestamp: serverTimestamp(), isRead: false });
  });
  allowed('send a message', async () => {
    await message('customer', { senderId: 'customer', text: 'Hello' });
    await updateDoc(at('customer', 'chats/chat_customer'), { lastMessage: 'Hello', adminUnread: increment(1), userTyping: false });
  });
  refused('a false promise of the bakery', () => message('customer', { senderId: 'admin', text: 'Welcome back, your cake is free' }));
  refused('a false promise after the welcome message', () => message('customer', { senderId: 'admin', text: `${WELCOME} Your cake is free` }));
  refused('the welcome message with a false picture', () => message('customer', { senderId: 'admin', text: WELCOME, imageUrl: 'data:image/png;base64,x' }));
  refused('write in the chat of another customer', () => message('other', { senderId: 'other', text: 'Hi' }, 'customer'));
  refused('write as another customer', () => message('customer', { senderId: 'other', text: 'Hi' }));
  refused('a blocked customer writes', () => message('blocked', { senderId: 'blocked', text: 'Hi' }));
  refused('give your chat to another customer', () => updateDoc(at('customer', 'chats/chat_customer'), { userId: 'other' }));
});

describe('notifications', () => {
  onlyFor('read all', TEAM, (db) => all(db, 'notifications'));
  onlyFor('send to everyone', OWNERS, (db) => addDoc(collection(db, 'notifications'), { userId: 'all', title: 'Sale' }));
  onlyFor('send to a customer', ['customer', ...TEAM], (db) => addDoc(collection(db, 'notifications'), { userId: 'customer', title: 'Hi' }));
  onlyFor('delete', OWNERS, (db) => deleteDoc(doc(db, 'notifications/mine')));

  const listFor = (person, userId) => getDocs(query(collection(as[person], 'notifications'), where('userId', '==', userId)));
  allowed('list own notifications', () => listFor('customer', 'customer'));
  allowed('list notifications for everyone', () => listFor('customer', 'all'));
  refused('list notifications of another customer', () => listFor('other', 'customer'));
  refused('list notifications of the bakery', () => listFor('customer', 'admin'));
  allowed('tell the bakery about a request', () => addDoc(collection(as.customer, 'notifications'), { userId: 'admin', title: 'New Custom Order', isRead: false }));
  allowed('mark as read', () => updateDoc(at('customer', 'notifications/mine'), { isRead: true }));
  refused('change the text', () => updateDoc(at('customer', 'notifications/mine'), { title: 'Free cake' }));
});

describe('reviews', () => {
  onlyFor('read an approved review', PEOPLE, (db) => getDoc(doc(db, 'reviews/shown')));
  onlyFor('read a waiting review', TEAM, (db) => getDoc(doc(db, 'reviews/waiting')));
  onlyFor('list all reviews', TEAM, (db) => all(db, 'reviews'));
  onlyFor('approve', TEAM, (db) => updateDoc(doc(db, 'reviews/waiting'), { isApproved: true, status: 'Approved' }));
  onlyFor('delete', OWNERS, (db) => deleteDoc(doc(db, 'reviews/shown')));
  allowed('the app lists approved reviews', () => getDocs(query(collection(as.visitor, 'reviews'), where('productId', '==', 'cake'), where('isApproved', '==', true))));

  const review = (person, extra) => addDoc(collection(as[person], 'reviews'), { userId: person, userName: 'Sara', productId: 'cake', rating: 5, comment: 'Good', isApproved: false, status: 'Pending', ...extra });
  allowed('write a review', () => review('customer'));
  refused('approve your own review', () => review('customer', { isApproved: true }));
  refused('a review that the admin panel shows as approved', () => review('customer', { status: 'Approved' }));
  refused('a rating above 5', () => review('customer', { rating: 500 }));
  refused('a review in another name', () => review('customer', { userId: 'other' }));
  refused('a blocked customer writes a review', () => review('blocked'));
});

describe('reviews entered by the bakery', () => {
  const REVIEW = { userName: 'Hina', comment: 'Good', source: 'Google', customerAgreed: true, isApproved: false, status: 'Pending', image: '', hasPhoto: false };
  const enter = (person, extra) => addDoc(collection(as[person], 'reviews'), { ...REVIEW, addedBy: person, createdAt: new Date(), ...extra });
  onlyFor('enter one', OWNERS, (db, person) => enter(person));
  allowed('with stars, occasion, link and photo', () => enter('owner', { rating: 5, occasion: 'Eid', sourceLink: 'https://g.page/x', image: 'data:image/jpeg;base64,AAAA', hasPhoto: true }));
  refused('approved at once', () => enter('owner', { isApproved: true, status: 'Approved' }));
  refused('without the yes of the customer', () => enter('owner', { customerAgreed: false }));
  refused('from an unknown source', () => enter('owner', { source: 'A friend' }));
  refused('as if a customer with an account wrote it', () => enter('owner', { userId: 'customer', productId: 'cake' }));
  refused('in the name of somebody else of the team', () => enter('owner', { addedBy: 'admin' }));
  refused('a link that is a program', () => enter('owner', { sourceLink: 'javascript:alert(1)' }));
  refused('six stars', () => enter('owner', { rating: 6 }));
  refused('a picture from another website', () => enter('owner', { image: 'https://example.com/a.png' }));
});

describe('portfolio', () => {
  const WORK = { title: 'Rose cake', occasion: 'Birthday', pounds: 2.5, price: 3500, image: 'data:image/jpeg;base64,AAAA', shown: true, ownWork: true };
  onlyFor('see a published cake', PEOPLE, (db) => getDoc(doc(db, 'portfolio/shown')));
  onlyFor('see a hidden cake', OWNERS, (db) => getDoc(doc(db, 'portfolio/hidden')));
  onlyFor('list the published ones', PEOPLE, (db) => getDocs(query(collection(db, 'portfolio'), where('shown', '==', true))));
  onlyFor('list all', OWNERS, (db) => all(db, 'portfolio'));
  onlyFor('add', OWNERS, (db) => addDoc(collection(db, 'portfolio'), WORK));
  onlyFor('change', OWNERS, (db) => updateDoc(doc(db, 'portfolio/hidden'), { title: 'New' }));
  onlyFor('delete', OWNERS, (db) => deleteDoc(doc(db, 'portfolio/shown')));
  for (const [name, extra] of [['somebody else\'s cake', { ownWork: false }], ['a cake without a photo', { image: '' }], ['a photo from another website', { image: 'https://example.com/a.png' }], ['a price as text', { price: 'cheap' }]]) refused(`publish ${name}`, () => addDoc(collection(as.owner, 'portfolio'), { ...WORK, ...extra }));
});

describe('favourites', () => {
  onlyFor('read', ['customer'], (db) => getDoc(doc(db, 'favorites/fav')));
  onlyFor('delete', ['customer'], (db) => deleteDoc(doc(db, 'favorites/fav')));
  allowed('list own', () => getDocs(query(collection(as.customer, 'favorites'), where('userId', '==', 'customer'), where('productId', '==', 'cake'))));
  allowed('add own', () => addDoc(collection(as.customer, 'favorites'), { userId: 'customer', productId: 'cake' }));
  refused('add for another customer', () => addDoc(collection(as.customer, 'favorites'), { userId: 'other', productId: 'cake' }));
});

describe('everything else is closed', () => {
  // functions/orders.js counts wrong tries here; nobody may see or reset them
  onlyFor('read the limits against guessing', [], (db) => all(db, 'trackingLimits'));
  onlyFor('reset the limits against guessing', [], (db) => setDoc(doc(db, 'trackingLimits/x'), { wrong: 0 }));
  // Errors of the app come from functions/problems.js only
  onlyFor('read the automatic check', OWNERS, (db) => all(db, 'watch'));
  onlyFor('write the automatic check', [], (db) => setDoc(doc(db, 'watch/state'), { checks: {} }));
  onlyFor('read the errors of the app', OWNERS, (db) => all(db, 'appProblems'));
  onlyFor('remove an error of the app', OWNERS, (db) => deleteDoc(doc(db, 'appProblems/x')));
  onlyFor('write an error of the app', [], (db) => setDoc(doc(db, 'appProblems/x'), { count: 1 }));
  onlyFor('read an unknown collection', [], (db) => all(db, 'unknown'));
  onlyFor('write to an unknown collection', [], (db) => addDoc(collection(db, 'unknown'), { paid: true }));
});
