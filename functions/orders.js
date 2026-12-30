// The one place where orders are made, for the website, the app and the admin panel.
// Everything that arrives here can have been changed on a phone or in a browser: the
// server looks up prices, discount, stock and role itself and decides total, status and source.
const { areasOf, closedOn, closedText, dayLimit, daysAhead, earliestText, feeFor, findArea, hoursNeeded, isCustomLine, isTooSoon, readMapLink, readTime, slotsOf, typedTimeProblem } = require('./delivery');
const { addOne, fingerprint, readCount } = require('./limits');
const { CHANNELS, describeSource } = require('./source');
const { roleOfLogin } = require('./team');
const { estimateFor, finishesOf, MAX_CUSTOM_POUNDS, MAX_GUESTS, MAX_TIERS } = require('./cakePlan');
const { advanceFor, getDiscount, lineTotal, soldByWeight, toNumber, unitOf } = require('./orderTotals');

const FIRST_NUMBER = 1001;
const PAYMENT_METHODS = ['cod'];
const FAR_DAYS = 365; // for the bakery itself; customers have the days from Settings
const MAX_LINES = 50;
const MAX_QUANTITY = 100;
const MIN_POUNDS = 0.5;
const MAX_POUNDS = 100;
const MAX_CHARS = 900000; // Firestore refuses documents over 1 MB
const MAX_WRONG_TRIES = 10; // for one order number, or one mobile number, in an hour
const ORDERS_PER_DAY = 10; // from one account, or for one mobile number that is not confirmed
const REQUESTS_PER_DAY = 10;
const HOUR = 3600000;
const DAY = 24 * HOUR;
// Guests order without a code by SMS, so they can order less often
const GUEST_PER_PHONE = 3; // in a day
const GUEST_PER_ADDRESS = 10; // in an hour; many phones of one mobile network can share an address
const GUEST_ALL = 60; // in an hour, from all guests together: the brake when a robot changes everything else
const TOO_MANY = 'That is a lot of orders for one day. Please contact us on WhatsApp or by phone for more.';
const TOO_BUSY = 'We cannot take more orders without a login at the moment. Please log in, or order on WhatsApp.';
// Real photos only. An SVG or a web page can contain a program, a link can spy on who opens it.
const PHOTO = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;
// The first bytes of a picture. A program that only calls itself a picture has others.
const PHOTO_BYTES = { png: /^89504e47/, jpeg: /^ffd8ff/, gif: /^47494638/, webp: /^52494646.{8}57454250/ };
const MAX_PHOTO_CHARS = 600000; // about 450 KB; the app and the website make it at most 250 KB
const isPicture = (value) => {
  const kind = PHOTO.exec(value)?.[1].replace('jpg', 'jpeg');
  return Boolean(kind) && PHOTO_BYTES[kind].test(Buffer.from(value.slice(value.indexOf(',') + 1, value.indexOf(',') + 25), 'base64').toString('hex'));
};
const PHONE_ERROR = 'Enter a valid mobile number, e.g. 0300-1234567';
const PHOTOS_TOO_LARGE = 'The design photos in this order are too large. Please remove one or use smaller photos.';

// Flavours or fillings of which the customer picks one.
// Keep in step with customer-app/src/utils/cakeChoices.js (a test compares them).
const NOT_CHOSEN = 'Not chosen, please ask';
const flavourChoicesOf = (product) => {
  const names = (Array.isArray(product?.flavourChoices) ? product.flavourChoices : []).map((name) => String(name ?? '').trim()).filter(Boolean);
  const each = names.filter((name, i) => names.findIndex((other) => other.toLowerCase() === name.toLowerCase()) === i);
  return each.length > 1 ? each : [];
};

// The bakery's calendar day. Pakistan is always 5 hours ahead of UTC.
const bakeryDay = (now, offset = 0) => new Date(now.getTime() + (5 + offset * 24) * 3600000).toISOString().slice(0, 10);

const isInStock = (product) => {
  if (!product || product.isAvailable === false) return false;
  if (product.stock === undefined || product.stock === null || product.stock === '') return true;
  return Number(product.stock) > 0;
};

// 03XXXXXXXXX, also typed as 03XX-XXXXXXX or +92 3XX XXXXXXX
const normalizePhone = (input) => {
  const text = String(input || '').trim();
  if (!/^\+?[\d\s()-]+$/.test(text)) return null;
  let digits = text.replace(/\D/g, '');
  if (digits.startsWith('0092')) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith('92') && digits.length === 12) digits = `0${digits.slice(2)}`;
  return /^03\d{9}$/.test(digits) ? digits : null;
};

// `db` and `FieldValue` come from firebase-admin; `HttpsError` from firebase-functions
const createOrderApi = ({ db, FieldValue, HttpsError, clock = () => new Date() }) => {
  const refuse = (message, code = 'invalid-argument', details) => { throw new HttpsError(code, message, details); };

  const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  // Unknown fields are refused, so that nobody can send a price, status or source of their own
  const onlyFields = (value, allowed, what = 'order') => {
    if (!isObject(value)) refuse(`The ${what} could not be read.`);
    const extra = Object.keys(value).find((key) => !allowed.includes(key));
    if (extra) refuse(`"${extra}" may not be sent with this ${what}.`);
  };
  const text = (value, label, max, { required = false } = {}) => {
    if (value !== undefined && value !== null && typeof value !== 'string') refuse(`${label} must be text.`);
    const clean = (value || '').trim();
    if (required && !clean) refuse(`${label} is required.`);
    if (clean.length > max) refuse(`${label} is too long (at most ${max} letters).`);
    return clean;
  };
  const photo = (value) => {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value === 'string' && value.length > MAX_PHOTO_CHARS) refuse('This photo is too large. Please choose a smaller one.');
    if (typeof value !== 'string' || !isPicture(value)) refuse('The design photo could not be read. Please attach a JPG, PNG or WebP picture.');
    return value;
  };
  const TOO_FAR = 'This date is too far away. Please choose an earlier date.';
  const day = (value, now, days) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) refuse('Please choose a date.');
    if (value < bakeryDay(now)) refuse('The selected date has passed. Please go back and choose another date.');
    if (value > bakeryDay(now, days)) refuse(TOO_FAR);
    return value;
  };
  // The days from Settings: closed, or too far away for what is in the cart
  const checkDay = (settings, date, lines, now) => {
    const closed = closedOn(settings, date);
    if (closed) refuse(closedText(closed), 'failed-precondition', { reason: 'closed' });
    if (date > bakeryDay(now, daysAhead(settings, lines))) refuse(TOO_FAR, 'failed-precondition', { reason: 'too-far' });
  };
  // Without an account and without a code: the bakery calls or writes before it starts
  const readGuest = (data) => {
    if (data.confirmBy === undefined) return false;
    if (!['call', 'whatsapp'].includes(data.confirmBy)) refuse('Please choose how we may confirm your order.');
    if (data.trap) refuse('This order could not be read.'); // a field that people cannot see
    return true;
  };
  // Google adds the real address at the end; what stands before it can be invented
  const addressOf = (context) => String(context.rawRequest?.headers?.['x-forwarded-for'] || context.rawRequest?.ip || '').split(',').pop().trim();
  const checkKey = (key) => {
    if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{16,64}$/.test(key)) refuse('Please update the app and try again.');
    return key;
  };
  // What the app says about itself: only for the bakery's information
  const readClient = (client) => {
    if (client === undefined || client === null) return { platform: '', fields: {} };
    onlyFields(client, ['platform', 'version', 'campaign']);
    const version = text(client.version, 'Version', 40);
    const campaign = {};
    if (client.campaign !== undefined && client.campaign !== null) {
      onlyFields(client.campaign, ['source', 'medium', 'campaign', 'term', 'content']);
      for (const [key, value] of Object.entries(client.campaign)) {
        const tag = text(value, 'Campaign', 200);
        if (tag) campaign[key] = tag;
      }
    }
    return {
      platform: client.platform,
      fields: { ...(version ? { appVersion: version } : {}), ...(Object.keys(campaign).length ? { campaign } : {}) },
    };
  };

  // Who is calling, read inside the transaction so that a block works at once
  const readCaller = async (tx, context) => {
    if (!context.auth) refuse('Please log in to place an order.', 'unauthenticated');
    const { uid, token = {} } = context.auth;
    const ref = db.collection('users').doc(uid);
    const snap = await tx.get(ref);
    const profile = snap.exists ? snap.data() : null;
    if (profile?.isBlocked) refuse('Your account cannot place orders. Please contact the bakery.', 'permission-denied');
    // A guest has no profile. Their number has been checked with a code by Firebase phone sign-in.
    const guestPhone = profile ? null : normalizePhone(token.phone_number);
    if (!profile && !guestPhone) refuse('Please log in or confirm your mobile number to place an order.', 'permission-denied');
    const config = profile?.role ? (await tx.get(db.collection('security').doc('config'))).data() : null;
    return { uid, ref, profile, role: roleOfLogin(profile, token, config), guestPhone, phoneByCode: normalizePhone(token.phone_number), email: token.email || '' };
  };

  const GUEST = { uid: 'guest', profile: null, role: null, guestPhone: null, phoneByCode: null, email: '' };

  // Nobody bakes ten cakes for the same stranger. Read before the first write; `use` counts this one.
  // `limits`: [name, most, time, message]
  const readLimits = async (tx, limits) => {
    const now = clock().getTime();
    const counted = [];
    for (const [name, most, length = DAY, message = TOO_MANY] of limits) {
      const ref = db.collection('orderLimits').doc(await fingerprint(name));
      const saved = await readCount(tx, ref, now, length);
      if (saved.count >= most) refuse(message, 'resource-exhausted');
      counted.push([ref, saved]);
    }
    return { use: () => counted.forEach(([ref, saved]) => addOne(tx, ref, saved)) };
  };

  const guestLimits = (phone, context) => {
    const address = addressOf(context);
    return [[`guest ${phone}`, GUEST_PER_PHONE], ...(address ? [[`address ${address}`, GUEST_PER_ADDRESS, HOUR, TOO_BUSY]] : []), ['all guests', GUEST_ALL, HOUR, TOO_BUSY]];
  };

  const counterRef = db.collection('counters').doc('orders');
  // Orders at the same moment wait for each other's number: try more often than the usual 5 times
  const inTransaction = (work) => db.runTransaction(work, { maxAttempts: 15 });
  // One series of numbers for all sources. Read before the first write of the transaction.
  const readNumber = async (tx) => {
    const snap = await tx.get(counterRef);
    const next = snap.exists ? snap.data().next : FIRST_NUMBER;
    return { orderNumber: `AB-${next}`, next };
  };
  const useNumber = (tx, { next }) => tx.set(counterRef, { next: next + 1 });

  const isTaken = (saved) => !['cancelled', 'rejected'].includes(saved.data().status);
  // "10:00-13:00" is full when the limit from Settings is reached. The orders themselves are
  // counted, so a cancelled order gives its place back.
  const countSlot = async (reader, date, slot) => {
    const { docs } = await reader(db.collection('orders').where('deliveryDate', '==', date).where('slot', '==', slot).select('status'));
    return docs.filter(isTaken).length;
  };
  const countDay = async (reader, date) => (await reader(db.collection('orders').where('deliveryDate', '==', date).select('status'))).docs.filter(isTaken).length;
  const chooseSlot = (settings, id) => {
    const slots = slotsOf(settings);
    if (slots.length === 0) return null;
    return slots.find((slot) => slot.id === id) || refuse('Please choose a time from the list. If you do not see a list, please update the app.', 'failed-precondition', { reason: 'choose-slot' });
  };
  const tooSoon = (hours, now) => refuse(`This order needs ${hours} hours. The earliest time is ${earliestText(hours, now)}.`, 'failed-precondition', { reason: 'too-soon', hours });

  const readLines = (items) => {
    if (!Array.isArray(items) || items.length === 0) refuse('Your cart is empty.');
    if (items.length > MAX_LINES) refuse('There are too many different items in this order.');
    return items.map((item) => {
      onlyFields(item, ['productId', 'quantity', 'customization', 'name', 'price'], 'item');
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_QUANTITY) refuse(`The quantity must be between 1 and ${MAX_QUANTITY}.`);
      const choice = item.customization || {};
      onlyFields(choice, ['size', 'flavor', 'message', 'themeColor', 'specialInstructions', 'designImageUrl'], 'item');
      return {
        ...item,
        customization: {
          size: text(choice.size, 'Size', 40),
          flavor: text(choice.flavor, 'Flavour', 100),
          message: text(choice.message, 'Message on cake', 300),
          themeColor: text(choice.themeColor, 'Theme colour', 100),
          specialInstructions: text(choice.specialInstructions, 'Special instructions', 1000),
          designImageUrl: photo(choice.designImageUrl),
        },
      };
    });
  };

  // Only a name or an address. A photo saved as text (up to 400 KB) stays in the menu: the admin
  // panel loads every order, so copies would make it slow and expensive.
  const menuPicture = (product) => {
    const image = product.image || product.images?.[0] || null;
    return String(image).startsWith('data:') ? null : image;
  };
  // An app or a saved cart from before the choice sends none: then the bakery has to ask
  const flavourOf = (item, product) => {
    const wanted = ['Standard', NOT_CHOSEN].includes(item.customization.flavor) ? '' : item.customization.flavor;
    const choices = flavourChoicesOf(product);
    if (choices.length === 0) return wanted || 'Standard';
    if (!wanted) return NOT_CHOSEN;
    return choices.find((name) => name.toLowerCase() === wanted.toLowerCase())
      || refuse(`${product.name} is not available in ${wanted} any more. Please choose the flavour again.`, 'failed-precondition', { reason: 'choose-flavour' });
  };
  // Turns the customer's choice into an order line with the price of the menu
  const priceLine = (item, product) => {
    const cake = soldByWeight(product);
    const unit = unitOf(product);
    const pounds = cake ? parseFloat(item.customization.size || '1') : 1;
    if (!(pounds >= MIN_POUNDS && pounds <= MAX_POUNDS)) refuse(`The weight of ${product.name} is not valid. Please choose it again.`);
    const price = toNumber(product.price);
    const size = cake ? `${pounds}lb` : (item.customization.size || '1pc');
    return {
      total: lineTotal(product, size, item.quantity),
      line: {
        productId: item.productId,
        productName: product.name || 'Item',
        productCategory: product.category || '',
        productPrice: price,
        originalPrice: price,
        unitPrice: price,
        discount: getDiscount(product.discount),
        image: menuPicture(product),
        quantity: item.quantity,
        isCake: cake,
        priceUnit: unit,
        ...(unit === 'box' ? { unitCount: toNumber(product.unitCount) } : {}),
        weight: cake ? size : null,
        sizeMultiplier: pounds,
        customization: { ...item.customization, size, flavor: flavourOf(item, product) },
        ...(product.eggless === true ? { eggless: true } : {}),
      },
    };
  };
  // Something that is not on the menu, with a price agreed by the bakery (admin panel only)
  const staffLine = (item) => {
    const name = text(item.name, 'Item name', 100, { required: true });
    if (!Number.isInteger(item.price) || item.price < 1 || item.price > 1000000) refuse(`Please enter a price in whole rupees for "${name}".`);
    return {
      total: item.price * item.quantity,
      line: {
        productId: 'custom_item', productName: name, productCategory: '', productPrice: item.price, originalPrice: item.price,
        unitPrice: item.price, discount: 0, image: null, quantity: item.quantity, isCake: false, weight: null,
        sizeMultiplier: 1, customization: item.customization, priceByStaff: true,
      },
    };
  };

  const fit = (order) => (JSON.stringify(order).length <= MAX_CHARS ? order : refuse(PHOTOS_TOO_LARGE));

  const orderAnswer = (id, order) => ({
    orderId: id,
    orderNumber: order.orderNumber,
    status: order.status,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    discount: order.discount,
    totalAmount: order.totalAmount,
    advanceRequired: order.advanceRequired || 0,
  });

  const placeOrder = async (data, context) => {
    onlyFields(data, ['key', 'channel', 'client', 'userName', 'userPhone', 'fulfillmentType', 'deliveryAddress', 'deliveryCity',
      'deliveryArea', 'landmark', 'mapLink', 'deliveryDate', 'deliveryTime', 'slot', 'whatsappUpdates', 'specialInstructions', 'bakeryNotes', 'paymentMethod',
      'items', 'expectedTotal', 'confirmBy', 'trap']);
    const byGuest = readGuest(data);
    if (!byGuest && !context.auth) refuse('Please log in to place an order.', 'unauthenticated');
    // The same key from the same person is always the same order: a double-click or a
    // retry after a lost answer finds the order that already exists.
    const orderRef = db.collection('orders').doc(`${byGuest ? 'guest' : context.auth.uid}_${checkKey(data.key)}`);
    const byStaff = data.channel !== undefined;
    if (byStaff && byGuest) refuse('"confirmBy" may not be sent with this order.');
    if (byStaff && !CHANNELS.includes(data.channel)) refuse('Please choose WhatsApp, Phone or Walk-in.');
    const client = readClient(data.client);
    const items = readLines(data.items);
    if (!byStaff && data.bakeryNotes !== undefined) refuse('"bakeryNotes" may not be sent with this order.');
    if (!['delivery', 'pickup'].includes(data.fulfillmentType)) refuse('Please choose delivery or pickup.');
    if (!PAYMENT_METHODS.includes(data.paymentMethod)) refuse('Please select a payment method.');
    const isPickup = data.fulfillmentType === 'pickup';
    const now = clock();
    const area = isPickup ? '' : text(data.deliveryArea, 'Area', 100);
    const slotId = text(data.slot, 'Time', 20);
    const landmark = isPickup ? '' : text(data.landmark, 'Landmark', 150);
    const pin = isPickup ? '' : text(data.mapLink, 'Map link', 1000);
    const mapLink = readMapLink(pin);
    if (pin && !mapLink) refuse('The map link must come from Google Maps. Open your place there, press Share and copy the link.');
    const details = {
      userName: text(data.userName, 'Name', 100, { required: true }),
      deliveryAddress: isPickup ? 'Bakery Pickup' : text(data.deliveryAddress, 'Address', 500, { required: true }),
      deliveryCity: isPickup ? 'Bakery Pickup' : text(data.deliveryCity, 'City', 100, { required: true }),
      deliveryDate: day(data.deliveryDate, now, FAR_DAYS),
      deliveryTime: text(data.deliveryTime, 'Time', 60, { required: !slotId }),
      specialInstructions: text(data.specialInstructions, 'Note', 2000),
      ...(landmark ? { landmark } : {}),
      ...(mapLink ? { mapLink } : {}),
      ...(data.whatsappUpdates === true ? { whatsappUpdates: true } : {}), // only when the customer said yes
      ...(byStaff ? { bakeryNotes: text(data.bakeryNotes, 'Notes for the baking team', 2000) } : {}),
    };
    if (!slotId && !/\d/.test(details.deliveryTime)) refuse('Please enter a time, e.g. 05:30 PM.');

    return inTransaction(async (tx) => {
      const caller = byGuest ? GUEST : await readCaller(tx, context);
      if (byStaff && !caller.role) refuse('Only the bakery can add orders by hand.', 'permission-denied');

      const existing = await tx.get(orderRef);
      if (existing.exists) return orderAnswer(orderRef.id, existing.data());

      const phone = caller.guestPhone || normalizePhone(data.userPhone);
      // Someone standing in the shop does not have to give a number
      if (!phone && !(data.channel === 'walk_in' && !data.userPhone)) refuse(PHONE_ERROR);

      // A number that was not confirmed with a code is a sign for the bakery to call first
      const phoneVerified = !byStaff && Boolean(phone) && caller.phoneByCode === phone;
      const limit = byStaff ? null : await readLimits(tx, byGuest ? guestLimits(phone, context)
        : [[`account ${caller.uid}`, ORDERS_PER_DAY], ...(phoneVerified ? [] : [[`phone ${phone}`, ORDERS_PER_DAY]])]);
      const settings = (await tx.get(db.collection('settings').doc('global'))).data();
      if (area && !findArea(settings, area)) refuse('We do not deliver to this area any more. Please choose your area again.', 'failed-precondition', { reason: 'choose-area' });
      if (!isPickup && !byStaff && !area && areasOf(settings).length > 0) refuse('Please choose your delivery area. If you do not see a list, please update the app.', 'failed-precondition', { reason: 'choose-area' });
      // The bakery may type its own time and may put more into a slot than customers can
      const slot = byStaff && !slotId ? null : chooseSlot(settings, slotId);
      if (!slot && !details.deliveryTime) refuse('Our delivery times have changed. Please choose a time again.', 'failed-precondition', { reason: 'choose-slot' });
      const typed = slot || byStaff ? '' : typedTimeProblem(settings, details.deliveryDate, details.deliveryTime, now);
      if (typed) refuse(typed, 'failed-precondition', { reason: 'choose-slot' });
      if (slot) {
        details.deliveryTime = slot.label;
        if (!byStaff && isTooSoon(details.deliveryDate, slot.from, 0.0001, now)) refuse('This time has passed. Please choose a later one.', 'failed-precondition', { reason: 'choose-slot' });
        if (!byStaff && slot.limit > 0 && await countSlot((query) => tx.get(query), details.deliveryDate, slot.id) >= slot.limit) {
          refuse(`${slot.label} is full on this day. Please choose another time.`, 'failed-precondition', { reason: 'slot-full' });
        }
      }

      const products = {};
      for (const item of items) {
        if (item.productId === undefined && byStaff) continue;
        if (typeof item.productId !== 'string' || !item.productId || item.productId.includes('/')) refuse('An item in this order is not on the menu.');
        if (item.name !== undefined || item.price !== undefined) refuse('A price may not be sent with this order.');
        if (!products[item.productId]) {
          const snap = await tx.get(db.collection('products').doc(item.productId));
          products[item.productId] = snap.exists ? snap.data() : { missing: true };
        }
      }
      const chosen = items.map((item) => ({ product: products[item.productId], custom: Boolean(item.customization.designImageUrl) }));
      if (!byStaff) checkDay(settings, details.deliveryDate, chosen, now);
      const mostOfDay = byStaff ? 0 : dayLimit(settings);
      if (mostOfDay > 0 && await countDay((query) => tx.get(query), details.deliveryDate) >= mostOfDay) {
        refuse('This day is fully booked. Please choose another date.', 'failed-precondition', { reason: 'day-full' });
      }
      const number = await readNumber(tx);

      const soldOut = Object.values(products).filter((product) => product.missing || !isInStock(product) || toNumber(product.price) <= 0);
      if (soldOut.length > 0) {
        const names = [...new Set(soldOut.map((product) => product.name || 'an item'))].join(', ');
        refuse(`Out of stock: ${names}. Please remove it from your cart.`, 'failed-precondition', { reason: 'out-of-stock' });
      }

      if (!byStaff) {
        const hours = hoursNeeded(settings, chosen);
        if (isTooSoon(details.deliveryDate, slot ? slot.from : readTime(details.deliveryTime), hours, now)) tooSoon(hours, now);
      }

      const lines = items.map((item) => (item.productId === undefined ? staffLine(item) : priceLine(item, products[item.productId])));
      const subtotal = lines.reduce((sum, line) => sum + line.total, 0);
      const deliveryFee = feeFor(settings, subtotal, data.fulfillmentType, area);
      const totalAmount = subtotal + deliveryFee;
      // The customer agreed to the total on the screen; never charge something else silently
      if (data.expectedTotal !== totalAmount) {
        refuse('Some prices have changed. Please check the new total, then place your order again.', 'failed-precondition', { reason: 'price-changed', totalAmount });
      }

      const sameDay = details.deliveryDate <= bakeryDay(now);
      const status = byStaff ? 'confirmed' : byGuest ? 'awaiting_confirmation' : sameDay ? 'waiting_for_approval' : 'placed';
      const isCustom = chosen.some(isCustomLine);
      const order = fit({
        ...details,
        orderNumber: number.orderNumber,
        ...(byStaff ? { source: 'admin', channel: data.channel } : { ...describeSource(context.app?.appId, client), ...client.fields }),
        userId: byStaff ? 'guest' : caller.uid,
        userPhone: phone || '',
        userEmail: byStaff ? '' : caller.email,
        products: lines.map(({ line }) => line),
        fulfillmentType: data.fulfillmentType,
        ...(area ? { deliveryArea: area } : {}),
        ...(slot ? { slot: slot.id } : {}),
        paymentMethod: data.paymentMethod,
        subtotal,
        deliveryFee,
        discount: 0,
        totalAmount,
        advancePaid: 0,
        ...(byStaff ? {} : { advanceRequired: advanceFor(settings, totalAmount, isCustom), phoneVerified }),
        ...(byGuest ? { confirmBy: data.confirmBy } : {}),
        isCustom,
        status,
        lastChange: 'created',
      });

      const stamp = FieldValue.serverTimestamp();
      tx.create(orderRef, { ...order, createdAt: stamp, updatedAt: stamp });
      useNumber(tx, number);
      tx.create(orderRef.collection('history').doc('created'), {
        action: 'created', from: '', to: status, by: caller.uid, byName: caller.profile?.name || details.userName, at: stamp,
      });
      if (!byStaff) {
        limit.use();
        if (caller.profile) tx.update(caller.ref, { orderCount: FieldValue.increment(1) });
        if (!byGuest) tx.create(db.collection('notifications').doc(), {
          userId: caller.uid,
          title: 'Order Placed! 🎂',
          body: `Your order #${number.orderNumber} has been placed successfully and is pending confirmation.`,
          type: 'order',
          orderId: orderRef.id,
          isRead: false,
          createdAt: stamp,
        });
      }
      return orderAnswer(orderRef.id, order);
    });
  };

  // A custom cake request has no price yet, but the same key, number and source as an order.
  // The order made from it later keeps this number.
  const requestCustomOrder = async (data, context) => {
    onlyFields(data, ['key', 'client', 'userName', 'category', 'dynamicOptions', 'specialInstructions', 'designImageUrl', 'deliveryDate', 'userPhone', 'confirmBy', 'trap',
      'occasion', 'guests', 'pounds', 'tiers', 'finish', 'deliveryTime', 'fulfillmentType', 'deliveryAddress', 'deliveryArea', 'venue', 'landmark', 'moreImages'], 'request');
    const byGuest = readGuest(data);
    if (!byGuest && data.userPhone !== undefined) refuse('"userPhone" may not be sent with this request.');
    if (!byGuest && !context.auth) refuse('Please log in to send a custom order request.', 'unauthenticated');
    const requestRef = db.collection('customOrders').doc(`${byGuest ? 'guest' : context.auth.uid}_${checkKey(data.key)}`);
    const client = readClient(data.client);
    const now = clock();
    const options = data.dynamicOptions || {};
    if (!isObject(options) || Object.keys(options).length > 60) refuse('The choices in this request could not be read.');
    // From the steps of the website; the app does not send them
    const count = (value, label, most, whole = true) => {
      if (value === undefined || value === null) return 0;
      if (typeof value !== 'number' || !(value > 0) || value > most || (whole && !Number.isInteger(value))) refuse(`${label} could not be read. Please enter a number up to ${most}.`);
      return value;
    };
    const guests = count(data.guests, 'The number of guests', MAX_GUESTS);
    const pounds = count(data.pounds, 'The weight', MAX_CUSTOM_POUNDS, false);
    const tiers = count(data.tiers, 'The number of tiers', MAX_TIERS);
    const occasion = text(data.occasion, 'Occasion', 60);
    const finish = text(data.finish, 'Finish', 100);
    const plan = {
      ...(occasion ? { Occasion: occasion } : {}),
      ...(guests ? { 'Number of Servings': `${guests} ${guests === 1 ? 'person' : 'people'}` } : {}),
      ...(pounds ? { 'Pound/Weight': `${pounds} lb` } : {}),
      ...(tiers ? { Tiers: String(tiers) } : {}),
      ...(finish ? { 'Cream/Frosting': finish } : {}),
    };
    const way = data.fulfillmentType;
    if (way !== undefined && !['delivery', 'pickup'].includes(way)) refuse('Please choose delivery or pickup.');
    const area = way === 'delivery' ? text(data.deliveryArea, 'Area', 100) : '';
    const place = way === 'delivery' ? {
      deliveryAddress: text(data.deliveryAddress, 'Address', 500, { required: true }),
      ...Object.fromEntries([['deliveryArea', area], ['venue', text(data.venue, 'Venue', 150)], ['landmark', text(data.landmark, 'Landmark', 150)]].filter(([, value]) => value)),
    } : {};
    const time = text(data.deliveryTime, 'Time', 60);
    if (data.moreImages !== undefined && (!Array.isArray(data.moreImages) || data.moreImages.length > 2)) refuse('Please attach at most 3 pictures.');
    const moreImages = (data.moreImages || []).map(photo).filter(Boolean);
    const typed = Object.fromEntries(Object.entries(options).map(([question, answer]) => [
      text(question, 'Question', 100, { required: true }),
      text(typeof answer === 'number' ? String(answer) : answer, question, 1000),
    ]));
    const request = {
      category: text(data.category, 'Category', 100) || 'Custom Cake',
      dynamicOptions: { ...plan, ...typed, ...plan }, // the checked numbers win and stand first
      ...(guests ? { guests } : {}),
      ...(way ? { fulfillmentType: way, ...place } : {}),
      ...(time ? { deliveryTime: time } : {}),
      ...(moreImages.length > 0 ? { moreImages } : {}),
      specialInstructions: text(data.specialInstructions, 'Special instructions', 3000),
      designImageUrl: photo(data.designImageUrl) || '',
      orderDate: bakeryDay(now),
      deliveryDate: day(data.deliveryDate, now, FAR_DAYS),
      status: 'pending_review',
      quotePrice: 0,
      ...describeSource(context.app?.appId, client),
      ...client.fields,
    };
    if (JSON.stringify(request).length > MAX_CHARS) refuse(PHOTOS_TOO_LARGE);
    const guestName = text(data.userName, 'Name', 100, { required: byGuest });
    const typedPhone = byGuest ? normalizePhone(data.userPhone) || refuse(PHONE_ERROR) : '';

    return inTransaction(async (tx) => {
      const caller = byGuest ? GUEST : await readCaller(tx, context);
      const existing = await tx.get(requestRef);
      if (existing.exists) return { requestId: requestRef.id, orderNumber: existing.data().orderNumber };
      const settings = (await tx.get(db.collection('settings').doc('global'))).data();
      // Weddings need longer, also when the cake itself is called something else
      const line = { product: { category: /wedding/i.test(occasion) ? 'Wedding Cakes' : request.category }, custom: true };
      checkDay(settings, request.deliveryDate, [line], now);
      const hours = hoursNeeded(settings, [line]);
      // Without a time (the app) the end of that day has to be late enough
      if (isTooSoon(request.deliveryDate, time ? readTime(time) : '23:59', hours, now)) tooSoon(hours, now);
      const wrongTime = time && !slotsOf(settings).some(({ label }) => label === time) ? typedTimeProblem(settings, request.deliveryDate, time, now) : '';
      if (wrongTime) refuse(wrongTime);
      if (way === 'delivery' && areasOf(settings).length > 0 && !findArea(settings, area)) refuse('Please choose your area.', 'failed-precondition', { reason: 'choose-area' });
      if (finish && finishesOf(settings).length > 0 && !finishesOf(settings).some(({ name }) => name === finish)) refuse('This kind of cake is not offered any more. Please choose again.', 'failed-precondition', { reason: 'choose-finish' });
      // Counted here and never taken from the browser. For the bakery, it is not the price.
      const cake = estimateFor(settings, { pounds, tiers, finish });
      const estimate = cake && { ...cake, deliveryFee: way ? feeFor(settings, cake.low, way, area) : 0 };
      const limit = await readLimits(tx, byGuest ? guestLimits(typedPhone, context) : [[`request ${caller.uid}`, REQUESTS_PER_DAY]]);
      const number = await readNumber(tx);
      limit.use();
      tx.create(requestRef, {
        ...request,
        ...(estimate ? { estimate } : {}),
        orderNumber: number.orderNumber,
        userId: caller.uid,
        userName: caller.profile?.name || guestName || 'Customer',
        userPhone: typedPhone || caller.guestPhone || caller.profile?.phone || '',
        ...(byGuest ? { confirmBy: data.confirmBy, phoneVerified: false } : {}),
        createdAt: FieldValue.serverTimestamp(),
      });
      tx.create(db.collection('notifications').doc(), {
        userId: 'admin',
        title: 'New Custom Order 🛒',
        body: `${caller.profile?.name || guestName || 'A guest'} has requested a custom order${client.platform === 'website' ? ' on the website' : ''}.`,
        type: 'custom_order',
        customCakeId: requestRef.id,
        isRead: false,
        createdAt: FieldValue.serverTimestamp(),
      });
      useNumber(tx, number);
      return { requestId: requestRef.id, orderNumber: number.orderNumber };
    });
  };

  // Orders saved directly by an older app version have no number yet
  const numberOrder = (orderRef) => inTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists || snap.data().orderNumber) return;
    const number = await readNumber(tx);
    tx.update(orderRef, { orderNumber: number.orderNumber });
    useNumber(tx, number);
  });

  // For guests: the order number together with the mobile number shows how far the order is.
  // Nobody may try out numbers until one fits, so wrong tries are counted for the order
  // number and for the mobile number. The answer never says which of the two was wrong.
  const trackOrder = async (data) => {
    onlyFields(data, ['orderNumber', 'phone'], 'question');
    const digits = /^#?(?:AB)?[\s-]*(\d{1,9})$/i.exec(text(data.orderNumber, 'Order number', 20, { required: true }));
    if (!digits) refuse('Please enter the order number, e.g. AB-1001.');
    const orderNumber = `AB-${Number(digits[1])}`;
    const phone = normalizePhone(data.phone);
    if (!phone) refuse(PHONE_ERROR);
    const now = clock().getTime();
    // Phone numbers are not stored, only a fingerprint
    const limits = await Promise.all([`order ${orderNumber}`, `phone ${phone}`].map(async (what) => db.collection('trackingLimits').doc(await fingerprint(what))));

    const found = await inTransaction(async (tx) => {
      const tries = [];
      for (const limit of limits) {
        const snap = await tx.get(limit);
        const saved = snap.exists ? snap.data() : null;
        tries.push(saved && saved.until > now ? saved : { wrong: 0, until: now + 3600000 });
      }
      if (tries.some(({ wrong }) => wrong >= MAX_WRONG_TRIES)) return 'too many';
      for (const name of ['orders', 'customOrders']) {
        const { docs } = await tx.get(db.collection(name).where('orderNumber', '==', orderNumber).limit(1));
        const saved = docs[0]?.data();
        if (saved && normalizePhone(saved.userPhone) === phone) return { ...saved, isCustomRequest: name === 'customOrders' };
      }
      limits.forEach((limit, i) => tx.set(limit, { wrong: tries[i].wrong + 1, until: tries[i].until, expireAt: new Date(tries[i].until) }));
      return null;
    });
    if (found === 'too many') refuse('Too many tries. Please wait an hour, or ask us on WhatsApp.', 'resource-exhausted');
    if (!found) refuse('We could not find an order with this number and mobile number. Please check both.', 'not-found');
    // No name, address or photos: a lost slip must not give them away
    return {
      orderNumber,
      isCustomRequest: found.isCustomRequest,
      status: found.status || 'placed',
      fulfillmentType: found.fulfillmentType || '',
      deliveryDate: found.deliveryDate || '',
      deliveryTime: found.deliveryTime || '',
      totalAmount: toNumber(found.isCustomRequest ? found.quotePrice : found.totalAmount),
      advancePaid: toNumber(found.advancePaid),
      refunded: toNumber(found.refunded),
      advanceRequired: toNumber(found.advanceRequired),
      depositReported: Boolean(found.depositReportedAt),
      items: found.isCustomRequest
        ? [{ name: found.category || 'Custom Cake', quantity: 1, size: '' }]
        : (found.products || []).map((line) => ({ name: line.productName || 'Item', quantity: line.quantity || 1, size: line.isCake ? line.weight || '' : line.priceUnit === 'box' && line.unitCount > 1 ? `box of ${line.unitCount}` : line.priceUnit === 'dozen' ? 'dozen' : '' })),
    };
  };

  // Which times of one day are taken, or without a date which days, so that nobody chooses one for
  // nothing. No numbers: they are the bakery's own business. Remembered for half a minute, because anybody may ask.
  const remembered = new Map();
  const fullDays = async (now) => {
    const saved = remembered.get('days');
    if (saved && now.getTime() - saved.at < 30000) return { days: saved.days };
    const most = dayLimit((await db.collection('settings').doc('global').get()).data());
    const counts = {};
    if (most > 0) {
      const { docs } = await db.collection('orders').where('deliveryDate', '>=', bakeryDay(now)).select('status', 'deliveryDate').get();
      docs.filter(isTaken).forEach((item) => { const date = item.data().deliveryDate; counts[date] = (counts[date] || 0) + 1; });
    }
    const days = Object.keys(counts).filter((date) => counts[date] >= most).sort();
    remembered.set('days', { at: now.getTime(), days });
    return { days };
  };
  const fullSlots = async (data) => {
    onlyFields(data, ['date'], 'question');
    const now = clock();
    if (data.date === undefined) return fullDays(now);
    const date = day(data.date, now, FAR_DAYS);
    const saved = remembered.get(date);
    if (saved && now.getTime() - saved.at < 30000) return { full: saved.full };
    const limited = slotsOf((await db.collection('settings').doc('global').get()).data()).filter((slot) => slot.limit > 0);
    const counts = await Promise.all(limited.map((slot) => countSlot((query) => query.get(), date, slot.id)));
    const full = limited.filter((slot, i) => counts[i] >= slot.limit).map((slot) => slot.id);
    if (remembered.size > 20) remembered.clear();
    remembered.set(date, { at: now.getTime(), full });
    return { full };
  };

  return { placeOrder, requestCustomOrder, fullSlots, trackOrder, numberOrder };
};

module.exports = { createOrderApi, flavourChoicesOf, NOT_CHOSEN, bakeryDay, normalizePhone, isInStock };
