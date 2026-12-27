import { placeOf, PLACES } from '../../customer-app/src/utils/places.js';
import { getRole } from '../context/access';
import { toDate, todayString, toNumber } from './format';
import { getSourceKey, SOURCES } from './orderSource';

const isCancelled = (order) => order.status === 'cancelled' || order.status === 'rejected';

// Cash on delivery counts once delivered; other payments count unless cancelled
export const isRevenue = (order) => {
  if (isCancelled(order)) return false;
  return !order.paymentMethod || order.paymentMethod === 'cod' ? order.status === 'delivered' : true;
};

// Customers are all accounts except the people who run the shop and the demo account
export const isCustomer = (user) =>
  !getRole({ role: user.role }) && (user.name || user.displayName || '').toLowerCase() !== 'documentation demo';

// `orders` must be sorted newest first
export const getDashboardMetrics = (orders, users, now = new Date()) => {
  const names = Object.fromEntries(users.map(user => [user.id, user.name || user.displayName]));
  const completed = orders.filter(order => order.status === 'delivered').length;

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    days.push({
      key: todayString(day), // includes the year: 5 March last year is another day
      date: day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      revenue: 0,
      orders: 0
    });
  }
  orders.forEach(order => {
    const created = toDate(order.createdAt);
    const day = created && days.find(item => item.key === todayString(created));
    if (!day) return;
    day.orders += 1;
    if (isRevenue(order)) day.revenue += toNumber(order.totalAmount);
  });

  return {
    revenue: orders.filter(isRevenue).reduce((sum, order) => sum + toNumber(order.totalAmount), 0),
    ordersCount: orders.length,
    completedOrdersCount: completed,
    successRate: orders.length > 0 ? Number(((completed / orders.length) * 100).toFixed(1)) : 0,
    usersCount: users.filter(isCustomer).length,
    recentOrders: orders.slice(0, 5).map(order => ({
      ...order,
      customerName: names[order.userId] || order.userName || 'Guest'
    })),
    trendData: days.map(({ date, revenue, orders: count }) => ({ date, revenue, orders: count }))
  };
};

// Orders, sales, cancelled orders and average order for every source, for orders placed
// from the first to the last day (YYYY-MM-DD, both included)
export const getSourceReport = (orders, from, to) => {
  const rows = Object.fromEntries(['total', ...Object.keys(SOURCES)].map(key => [key, { key, orders: 0, sales: 0, cancelled: 0, kept: 0 }]));
  orders.forEach(order => {
    const created = toDate(order.createdAt);
    const day = created && todayString(created);
    if (!day || day < from || day > to) return;
    [rows.total, rows[getSourceKey(order)]].forEach(row => {
      row.orders += 1;
      if (isCancelled(order)) row.cancelled += 1;
      else row.kept += toNumber(order.totalAmount);
      if (isRevenue(order)) row.sales += toNumber(order.totalAmount);
    });
  });
  const { total, ...sources } = Object.fromEntries(Object.values(rows).map(({ kept, ...row }) => {
    const count = row.orders - row.cancelled;
    return [row.key, { ...row, average: count > 0 ? Math.round(kept / count) : 0 }];
  }));
  return { total, sources: Object.values(sources).filter(row => row.orders > 0) };
};

export const VISIT_COLUMNS = [
  ['visit', 'Visits'], ['product', 'Product views'], ['cart', 'Cart'], ['checkout', 'Checkout'],
  ['orders', 'Orders'], ['repeat', 'Repeat orders'], ['cancelled', 'Cancelled'],
];
const STEPS = ['visit', 'product', 'cart', 'checkout'];
const phoneOf = (order) => String(order.userPhone || '').replace(/\D/g, '').slice(-10);

// From a visit to an order, per source and per place the visitor came from. `days` are the
// anonymous daily counts of functions/visits.js; WhatsApp, phone and walk-in have no visits (null).
export const getVisitReport = (orders, days, from, to) => {
  const count = (name, step) => days.reduce((sum, day) => sum + toNumber(day[`${name}_${step}`]), 0);
  const counted = ['website', 'android', 'ios'];
  const rowOf = (key, hasVisits) => ({ key, ...Object.fromEntries(STEPS.map((step) => [step, hasVisits ? count(key, step) : null])), orders: 0, repeat: 0, cancelled: 0 });
  const sources = Object.fromEntries(Object.keys(SOURCES).map((key) => [key, rowOf(key, counted.includes(key))]));
  const places = Object.fromEntries(Object.keys(PLACES).map((key) => [key, rowOf(key, true)]));

  const known = new Set(); // accounts and phone numbers with an earlier order that was not cancelled
  [...orders].sort((a, b) => (toDate(a.createdAt)?.getTime() || 0) - (toDate(b.createdAt)?.getTime() || 0)).forEach((order) => {
    const customer = [order.source !== 'admin' && order.userId && order.userId !== 'guest' && `id ${order.userId}`, phoneOf(order).length === 10 && `phone ${phoneOf(order)}`].filter(Boolean);
    const created = toDate(order.createdAt);
    const day = created && todayString(created);
    if (day && day >= from && day <= to) {
      const key = getSourceKey(order);
      [sources[key], counted.includes(key) && places[placeOf(order.campaign?.source)]].filter(Boolean).forEach((row) => {
        row.orders += 1;
        if (isCancelled(order)) row.cancelled += 1;
        else if (customer.some((name) => known.has(name))) row.repeat += 1;
      });
    }
    if (!isCancelled(order)) customer.forEach((name) => known.add(name));
  });
  const used = (row) => counted.includes(row.key) || [...STEPS, 'orders'].some((step) => row[step] > 0);
  return { sources: Object.values(sources).filter(used), places: Object.values(places).filter((row) => [...STEPS, 'orders'].some((step) => row[step] > 0)) };
};
