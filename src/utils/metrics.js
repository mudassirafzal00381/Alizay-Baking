import { getRole } from '../context/access';
import { toDate, todayString, toNumber } from './format';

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
