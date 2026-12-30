import { depositOf } from '../../customer-app/src/utils/pricing.js';
import { todayString, toDate, toNumber } from './format';

// The money of one order. functions/payments.js writes these fields, nobody else.
export const moneyOf = (order) => {
  const total = Math.round(toNumber(order.totalAmount));
  const paid = toNumber(order.advancePaid);
  const isCancelled = ['cancelled', 'rejected'].includes(order.status);
  return {
    total,
    paid,
    isCancelled,
    held: toNumber(order.moneyHeld ?? order.advancePaid), // in the bakery's account or till now
    refunded: toNumber(order.refunded),
    left: isCancelled ? 0 : Math.max(0, total - paid),
    advanceOpen: isCancelled || order.status === 'delivered' ? 0 : Math.max(0, toNumber(order.advanceRequired) - paid),
  };
};

export const PAYMENT_STATES = {
  refund_due: { label: 'Give money back', color: '#b91c1c' },
  advance_needed: { label: 'Advance needed', color: '#b91c1c' },
  advance_received: { label: 'Advance received, please check', color: '#b45309' },
  not_paid: { label: 'Not paid', color: '#64748b' },
  part_paid: { label: 'Part paid', color: '#b45309' },
  paid: { label: 'Paid', color: '#15803d' },
  refunded: { label: 'Refunded', color: '#475569' },
  closed: { label: 'Nothing to pay', color: '#64748b' },
};
export const paymentState = (order) => {
  const { isCancelled, held, refunded, advanceOpen, paid, left } = moneyOf(order);
  if (isCancelled) return held > 0 ? 'refund_due' : refunded > 0 ? 'refunded' : 'closed';
  if (refunded > 0 && held <= 0 && paid > 0) return 'refunded';
  if (advanceOpen > 0) return depositOf(order).status === 'received' ? 'advance_received' : 'advance_needed';
  if (left <= 0) return 'paid';
  return paid > 0 ? 'part_paid' : 'not_paid';
};

// What arrived and what was given back, per day and per way (bank, JazzCash, cash...), to be
// compared with the statement of the bank or gateway. Removed lines do not count.
export const dailyTotals = (lines) => {
  const days = {};
  lines.filter((line) => !line.removedBy).forEach((line) => {
    const date = toDate(line.at);
    if (!date) return;
    const day = todayString(date);
    days[day] ??= { day, received: 0, refunded: 0, methods: {} };
    const way = days[day].methods[line.method] ??= { received: 0, refunded: 0 };
    const side = line.type === 'refund' ? 'refunded' : 'received';
    days[day][side] += toNumber(line.amount);
    way[side] += toNumber(line.amount);
  });
  return Object.values(days).sort((a, b) => b.day.localeCompare(a.day));
};
