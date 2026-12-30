'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatStatus } from '../../../customer-app/src/constants/orderConstants.js';
import { orderLabel } from '../../../customer-app/src/utils/orderNumber.js';
import { watchOrders } from '../lib/client/account';
import { useSession } from '../lib/client/session';
import { longDate, rupees } from '../lib/format';
import Waiting from './Waiting';

export const NeedsLogin = ({ next }) => <div className="empty tall"><p>Please log in to see your orders.</p><p><Link className="main" href={`/account?next=${next}`}>Log in</Link></p><p>Or <Link href="/track">track one order</Link> with its number.</p></div>;

const statusText = (order) => { const text = formatStatus(order.status || (order.isCustomRequest ? 'pending_review' : 'placed')).toLowerCase(); return text[0].toUpperCase() + text.slice(1); };

const OrderList = () => {
  const session = useSession();
  const uid = session.user?.uid;
  const [orders, setOrders] = useState(null);
  const [problem, setProblem] = useState('');
  useEffect(() => (uid ? watchOrders(uid, setOrders, () => setProblem('Your orders could not be loaded. Please check your internet and open this page again.')) : undefined), [uid]);

  if (session.status === 'out') return <NeedsLogin next="/account/orders" />;
  if (problem) return <p className="problem" role="alert">{problem}</p>;
  if (!orders) return <Waiting>Opening your orders...</Waiting>;
  if (orders.length === 0) return <div className="empty tall"><p>You have not ordered yet.</p><p><Link className="main" href="/menu">See the menu</Link></p></div>;
  return (
    <ul className="orders">
      {orders.map((order) => {
        const total = Number(order.isCustomRequest ? order.quotePrice : order.totalAmount) || 0;
        const what = order.isCustomRequest ? order.category || 'Custom cake' : (order.products || []).map((line) => `${line.quantity || 1} x ${line.productName || 'Item'}`).join(', ');
        return (
          <li key={order.id}>
            <Link href={`/account/orders/${order.isCustomRequest ? 'request' : 'order'}/${encodeURIComponent(order.id)}`} prefetch={false}>
              <span><b>{orderLabel(order)}</b> {statusText(order)}</span>
              <span>{what}</span>
              <span className="help">{[order.deliveryDate && longDate(order.deliveryDate), total > 0 && rupees(total)].filter(Boolean).join(', ')}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
};
export default OrderList;
