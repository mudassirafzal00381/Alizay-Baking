import { useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { History } from 'lucide-react';
import { db } from '../firebase/config';
import { toDate } from '../utils/format';
import { paymentWay } from '../utils/paymentWays';
import { statusLabel } from '../utils/orderStatus';

const MONEY = { payment: 'confirmed', payment_removed: 'removed', refund: 'given back', refund_removed: 'given back: removed' };
const describe = (line) => {
  if (line.action === 'created') return `Order created (${statusLabel(line.to)})`;
  if (MONEY[line.action]) return `PKR ${Number(line.amount).toLocaleString()} ${paymentWay(line.method)} ${MONEY[line.action]}`;
  return `${statusLabel(line.from)} → ${statusLabel(line.to)}`;
};

// Who changed the order, what and when. Nobody can change or delete these lines (firestore.rules).
const OrderHistory = ({ orderId }) => {
  const [state, setState] = useState({ lines: [], message: 'Loading...' });
  useEffect(() => onSnapshot(query(collection(db, 'orders', orderId, 'history'), orderBy('at', 'desc')), (snapshot) => {
    setState({ lines: snapshot.docs.map(item => ({ id: item.id, ...item.data() })), message: 'No changes saved. The history started later than this order.' });
  }, (error) => {
    console.error('Error loading the history:', error);
    setState({ lines: [], message: 'The history could not be loaded.' });
  }), [orderId]);

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '700', fontSize: '0.95rem', marginBottom: '10px', color: '#1e293b' }}>
        <History size={18} /> History
      </div>
      {state.lines.length === 0 && <div style={{ fontSize: '0.85rem', color: '#64748b' }}>{state.message}</div>}
      <ul aria-label="History" style={{ listStyle: 'none', margin: 0, padding: 0, fontSize: '0.85rem', display: 'grid', gap: '6px' }}>
        {state.lines.map(line => (
          <li key={line.id} style={{ color: '#475569' }}>
            <strong>{describe(line)}</strong>
            {' '}by {line.byName || 'No name'} · {toDate(line.at)?.toLocaleString() || 'just now'}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default OrderHistory;
