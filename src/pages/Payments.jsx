import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collectionGroup, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { Download, Loader2 } from 'lucide-react';
import { db } from '../firebase/config';
import { downloadCsv, paymentsToCsv } from '../utils/csv';
import { todayString, toDate, toNumber } from '../utils/format';
import { orderCode } from '../utils/orderStatus';
import { dailyTotals, moneyOf, paymentState } from '../utils/payment';
import { paymentWay } from '../utils/paymentWays';
import { useLiveOrders } from '../utils/useLiveOrders';

const money = (value) => `PKR ${Math.round(toNumber(value)).toLocaleString()}`;
const inputStyle = { padding: '0.5rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--glass-border)', background: 'white', fontFamily: 'Outfit' };
const daysAgo = (days) => { const now = new Date(); return todayString(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days)); };
const startOf = (day, offset = 0) => { const [year, month, date] = day.split('-').map(Number); return new Date(year, month - 1, date + offset); };

// Every payment of the chosen days, live
const usePayments = ({ from, to }) => {
  const [state, setState] = useState({ key: '', lines: [], isError: false });
  const key = `${from} ${to}`;
  useEffect(() => {
    if (!from || !to) return undefined;
    return onSnapshot(query(collectionGroup(db, 'payments'), where('at', '>=', startOf(from)), where('at', '<', startOf(to, 1)), orderBy('at', 'desc')), (snapshot) => {
      setState({ key: `${from} ${to}`, lines: snapshot.docs.map(item => ({ id: item.id, ...item.data() })), isError: false });
    }, (error) => {
      console.error('Error loading the payments:', error);
      setState({ key: `${from} ${to}`, lines: [], isError: true });
    });
  }, [from, to]);
  return { ...state, isLoading: state.key !== key };
};

// Money of all orders: what arrived each day, and what still has to be given back
const Payments = () => {
  const [dates, setDates] = useState({ from: daysAgo(6), to: todayString() });
  const { lines, isLoading, isError } = usePayments(dates);
  const { orders } = useLiveOrders();
  const toGiveBack = orders.filter(order => paymentState(order) === 'refund_due');
  const set = (name) => (e) => { if (e.target.value) setDates({ ...dates, [name]: e.target.value }); };

  return (
    <div className="animate-fade-in">
      <div className="page-header" style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', justifyContent: 'space-between', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem' }}>Payments</h1>
          <p style={{ color: 'var(--color-text-muted)' }}>Compare each day with your bank, wallet and cash box.</p>
        </div>
        <button type="button" className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} disabled={lines.length === 0} onClick={() => downloadCsv(paymentsToCsv(lines), `payments-${dates.from}-${dates.to}.csv`)}>
          <Download size={16} /> Export CSV
        </button>
      </div>

      {toGiveBack.length > 0 && (
        <section className="glass" aria-label="Money to give back" style={{ padding: '1.25rem', marginBottom: '2rem', borderLeft: '4px solid #ef4444' }}>
          <h3 style={{ marginBottom: '0.5rem' }}>Money to give back</h3>
          <p style={{ color: 'var(--color-text-muted)', marginBottom: '0.5rem' }}>These orders are cancelled, but the customer has already paid.</p>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '6px' }}>
            {toGiveBack.map(order => (
              <li key={order.id}><Link to={`/orders?search=${encodeURIComponent(order.orderNumber || order.id)}`}>#{orderCode(order)}</Link> · {order.userName || 'Guest'} · <strong>{money(moneyOf(order).held)}</strong></li>
            ))}
          </ul>
        </section>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', marginBottom: '1rem' }}>
        <label>From <input type="date" style={inputStyle} value={dates.from} max={dates.to} onChange={set('from')} /></label>
        <label>To <input type="date" style={inputStyle} value={dates.to} min={dates.from} onChange={set('to')} /></label>
      </div>

      {isLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}><Loader2 className="animate-spin" size={40} color="var(--color-primary)" /></div>
      ) : isError ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: '#ef4444' }}>Failed to load the payments.</div>
      ) : lines.length === 0 ? (
        <p style={{ color: 'var(--color-text-muted)' }}>No payments on these days.</p>
      ) : (
        <>
          <div className="glass" style={{ padding: '1rem', overflowX: 'auto', marginBottom: '2rem' }}>
            <table className="custom-table" aria-label="Daily totals" style={{ minWidth: '520px' }}>
              <thead><tr><th>Day</th><th>Received</th><th>Given Back</th><th>Left</th></tr></thead>
              <tbody>
                {dailyTotals(lines).map(({ day, received, refunded, methods }) => (
                  <Fragment key={day}>
                    <tr style={{ fontWeight: 700 }}><td>{day}</td><td>{money(received)}</td><td>{money(refunded)}</td><td>{money(received - refunded)}</td></tr>
                    {Object.entries(methods).map(([method, way]) => (
                      <tr key={method} style={{ color: 'var(--color-text-muted)' }}><td style={{ paddingLeft: '2rem' }}>{paymentWay(method)}</td><td>{money(way.received)}</td><td>{money(way.refunded)}</td><td>{money(way.received - way.refunded)}</td></tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <div className="glass" style={{ padding: '1rem', overflowX: 'auto' }}>
            <table className="custom-table" aria-label="All payments" style={{ minWidth: '820px' }}>
              <thead><tr><th>Time</th><th>Order</th><th>Amount</th><th>How</th><th>Transaction ID</th><th>Confirmed By</th><th>Note</th></tr></thead>
              <tbody>
                {lines.map(line => (
                  <tr key={line.id} style={line.removedBy ? { textDecoration: 'line-through', color: 'var(--color-text-muted)' } : undefined}>
                    <td>{toDate(line.at)?.toLocaleString() || 'just now'}</td>
                    <td><Link to={`/orders?search=${encodeURIComponent(line.orderNumber || '')}`}>#{line.orderNumber}</Link></td>
                    <td style={line.type === 'refund' ? { color: '#b91c1c' } : undefined}>{line.type === 'refund' ? '− ' : ''}{money(line.amount)}</td>
                    <td>{paymentWay(line.method)}</td>
                    <td>{line.reference || '-'}</td>
                    <td>{line.byName}</td>
                    <td>{[line.reason, line.alsoUsedFor && `ID also used for ${line.alsoUsedFor}`, line.removedBy && `removed by ${line.removedByName}`].filter(Boolean).join(' · ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem', marginTop: '0.75rem' }}>
        Only money that somebody has confirmed in an order is counted here. Cash at the door counts after "The Money Has Arrived".
      </p>
    </div>
  );
};

export default Payments;
