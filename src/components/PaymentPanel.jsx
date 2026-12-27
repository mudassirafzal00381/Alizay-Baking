import { useEffect, useRef, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { Wallet } from 'lucide-react';
import { db } from '../firebase/config';
import { useAccess } from '../context/access';
import { cancelPayment, confirmPayment, PAYMENT_WAYS, paymentWay } from '../services/payments';
import { toDate, toNumber } from '../utils/format';

const money = (value) => `PKR ${Math.round(toNumber(value)).toLocaleString()}`;
const inputStyle = { width: '100%', padding: '9px', border: '1px solid #cbd5e1', borderRadius: '8px', outline: 'none', background: 'white', font: 'inherit' };
const newKey = () => crypto.randomUUID();

// Money that has really arrived. A screenshot from a customer is not enough.
const PaymentPanel = ({ order }) => {
  const { isOwner } = useAccess();
  const [payments, setPayments] = useState([]);
  const [form, setForm] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState('');
  const key = useRef(newKey()); // the same for a retry, so that nothing is counted twice

  useEffect(() => onSnapshot(query(collection(db, 'orders', order.id, 'payments'), orderBy('at', 'desc')),
    (snapshot) => setPayments(snapshot.docs.map(item => ({ id: item.id, ...item.data() }))),
    (error) => console.error('Error loading the payments:', error)), [order.id]);

  const paid = toNumber(order.advancePaid);
  const left = Math.round(toNumber(order.totalAmount)) - paid;
  const needed = Math.max(0, toNumber(order.advanceRequired) - paid);
  const closed = ['cancelled', 'rejected'].includes(order.status);
  const set = (name) => (e) => { setForm({ ...form, [name]: e.target.value }); key.current = newKey(); };

  const run = async (work) => {
    if (isSaving) return;
    setIsSaving(true);
    setProblem('');
    try {
      await work();
    } catch (error) {
      setProblem(error.message);
    } finally {
      setIsSaving(false);
    }
  };
  const save = (e) => {
    e.preventDefault();
    run(async () => {
      const payment = { key: key.current, orderId: order.id, amount: Number(form.amount), method: form.method, ...(form.method === 'cash' ? {} : { reference: form.reference }) };
      try {
        await confirmPayment(payment);
      } catch (error) {
        if (error.reason !== 'used-before' || !window.confirm(`${error.message}\n\nHas the money for THIS order really arrived in your account too?`)) throw error;
        await confirmPayment({ ...payment, usedBeforeIsFine: true });
      }
      key.current = newKey();
      setForm(null);
    });
  };
  const remove = (payment) => {
    if (window.confirm(`Remove ${money(payment.amount)} from this order? The line stays visible as removed.`)) run(() => cancelPayment(order.id, payment.id));
  };

  return (
    <section aria-label="Payments" style={{ fontSize: '0.88rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '700', fontSize: '0.95rem', marginBottom: '10px', color: '#1e293b' }}><Wallet size={18} /> Payments</div>
      {needed > 0 && !closed && <p style={{ color: '#b91c1c', fontWeight: 600 }}>Advance still needed: {money(needed)}</p>}
      <p>Received: <strong>{money(paid)}</strong> · Still to pay: <strong>{money(left)}</strong></p>
      <ul style={{ listStyle: 'none', margin: '6px 0', padding: 0, display: 'grid', gap: '6px' }}>
        {payments.map(item => (
          <li key={item.id} style={{ color: '#475569', overflowWrap: 'anywhere' }}>
            <span style={item.removedBy ? { textDecoration: 'line-through' } : undefined}><strong>{money(item.amount)}</strong> {paymentWay(item.method)}{item.reference && ` · ID ${item.reference}`}</span>
            {' '}· confirmed by {item.byName} · {toDate(item.at)?.toLocaleString() || 'just now'}
            {item.alsoUsedFor && <strong style={{ color: '#b91c1c' }}> · this ID was also used for {item.alsoUsedFor}</strong>}
            {item.removedBy ? ` · removed by ${item.removedByName}` : isOwner && <button type="button" disabled={isSaving} onClick={() => remove(item)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', textDecoration: 'underline', font: 'inherit' }}>Remove</button>}
          </li>
        ))}
      </ul>
      {problem && <p role="alert" style={{ color: '#b91c1c' }}>{problem}</p>}
      {!form && left > 0 && !closed && (
        <button type="button" className="btn btn-secondary" onClick={() => setForm({ amount: String(needed || left), method: 'bank', reference: '' })}>Confirm a Payment</button>
      )}
      {form && (
        <form onSubmit={save} style={{ display: 'grid', gap: '10px', background: '#f8fafc', padding: '12px', borderRadius: '10px' }}>
          <p style={{ fontWeight: 600 }}>First look into your bank or wallet account. A screenshot can be false.</p>
          <label>Amount (PKR)<input type="number" min="1" max={left} step="1" required style={inputStyle} value={form.amount} onChange={set('amount')} /></label>
          <label>How it arrived
            <select style={inputStyle} value={form.method} onChange={set('method')}>{PAYMENT_WAYS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          </label>
          {form.method !== 'cash' && <label>Transaction ID<input type="text" required maxLength={60} style={inputStyle} value={form.reference} onChange={set('reference')} /></label>}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="submit" className="btn btn-primary" disabled={isSaving}>The Money Has Arrived</button>
            <button type="button" className="btn btn-secondary" onClick={() => { setForm(null); setProblem(''); }}>Close</button>
          </div>
        </form>
      )}
    </section>
  );
};

export default PaymentPanel;
