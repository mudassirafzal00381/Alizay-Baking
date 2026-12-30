import { useEffect, useRef, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { Wallet } from 'lucide-react';
import { db } from '../firebase/config';
import { useAccess } from '../context/access';
import { cancelPayment, confirmPayment, markDepositReported, refundPayment } from '../services/payments';
import { depositOf } from '../../customer-app/src/utils/pricing.js';
import { toDate, toNumber } from '../utils/format';
import { moneyOf, PAYMENT_STATES, paymentState } from '../utils/payment';
import { PAYMENT_WAYS, paymentWay } from '../utils/paymentWays';

const money = (value) => `PKR ${Math.round(toNumber(value)).toLocaleString()}`;
const inputStyle = { width: '100%', padding: '9px', border: '1px solid #cbd5e1', borderRadius: '8px', outline: 'none', background: 'white', font: 'inherit' };
const DEPOSIT = { pending: 'Pending', received: 'Received, please check your account', confirmed: 'Confirmed' };
const newKey = () => crypto.randomUUID();

// Money that has really arrived. A screenshot from a customer is not enough.
const PaymentPanel = ({ order }) => {
  const { isOwner, person } = useAccess();
  const [payments, setPayments] = useState([]);
  const [form, setForm] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState('');
  const key = useRef(newKey()); // the same for a retry, so that nothing is counted twice

  useEffect(() => onSnapshot(query(collection(db, 'orders', order.id, 'payments'), orderBy('at', 'desc')),
    (snapshot) => setPayments(snapshot.docs.map(item => ({ id: item.id, ...item.data() }))),
    (error) => console.error('Error loading the payments:', error)), [order.id]);

  const { total, paid, held, refunded, left, isCancelled, advanceOpen: needed } = moneyOf(order);
  const deposit = depositOf(order);
  const state = PAYMENT_STATES[paymentState(order)];
  const canRefund = isOwner && held > 0 && (isCancelled || order.status === 'delivered');
  const open = (kind, amount) => { key.current = newKey(); setProblem(''); setForm({ kind, amount: String(amount), method: 'bank', reference: '', reason: '' }); };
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
      const isRefund = form.kind === 'refund';
      const line = {
        key: key.current, orderId: order.id, amount: Number(form.amount), method: form.method,
        ...(form.method === 'cash' ? {} : { reference: form.reference }), ...(isRefund ? { reason: form.reason } : form.kind === 'late' ? { lateIsFine: true } : {}),
      };
      const send = isRefund ? refundPayment : confirmPayment;
      try {
        await send(line);
      } catch (error) {
        const question = isRefund ? 'Have you really sent the money for THIS order too?' : 'Has the money for THIS order really arrived in your account too?';
        if (error.reason !== 'used-before' || !window.confirm(`${error.message}\n\n${question}`)) throw error;
        await send({ ...line, usedBeforeIsFine: true });
      }
      key.current = newKey();
      setForm(null);
    });
  };
  const remove = (payment) => {
    if (window.confirm(`Remove this line of ${money(payment.amount)}? The line stays visible as removed.`)) run(() => cancelPayment(order.id, payment.id));
  };

  return (
    <section aria-label="Payments" style={{ fontSize: '0.88rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '700', fontSize: '0.95rem', marginBottom: '10px', color: '#1e293b' }}><Wallet size={18} /> Payments</div>
      {deposit.status && <p>Advance {money(deposit.required)}: <strong>{DEPOSIT[deposit.status]}</strong> · Balance: <strong>{money(deposit.balance)}</strong></p>}
      {needed > 0 && <p style={{ color: '#b91c1c', fontWeight: 600 }}>Advance still needed: {money(needed)}</p>}
      <p><strong style={{ color: state.color }}>{state.label}</strong> · Received: <strong>{money(held + refunded)}</strong>{!isCancelled && <> · Still to pay: <strong>{money(left)}</strong></>}{refunded > 0 && <> · Given back: <strong>{money(refunded)}</strong></>}</p>
      {isCancelled && held > 0 && <p style={{ color: '#b91c1c', fontWeight: 600 }}>This order is cancelled, but {money(held)} of the customer is still with you.{!isOwner && ' Please tell the owner.'}</p>}
      <ul style={{ listStyle: 'none', margin: '6px 0', padding: 0, display: 'grid', gap: '6px' }}>
        {payments.map(item => (
          <li key={item.id} style={{ color: '#475569', overflowWrap: 'anywhere' }}>
            <span style={item.removedBy ? { textDecoration: 'line-through' } : undefined}>{item.type === 'refund' && 'Given back: '}<strong>{money(item.amount)}</strong> {paymentWay(item.method)}{item.reference && ` · ID ${item.reference}`}</span>
            {item.reason && ` · ${item.reason}`}
            {' '}· confirmed by {item.byName} · {toDate(item.at)?.toLocaleString() || 'just now'}
            {item.alsoUsedFor && <strong style={{ color: '#b91c1c' }}> · this ID was also used for {item.alsoUsedFor}</strong>}
            {item.removedBy ? ` · removed by ${item.removedByName}` : isOwner && <button type="button" disabled={isSaving} onClick={() => remove(item)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', textDecoration: 'underline', font: 'inherit' }}>Remove</button>}
          </li>
        ))}
      </ul>
      {problem && <p role="alert" style={{ color: '#b91c1c' }}>{problem}</p>}
      {!form && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {left > 0 && <button type="button" className="btn btn-secondary" onClick={() => open('payment', needed || left)}>Confirm a Payment</button>}
          {needed > 0 && deposit.status === 'pending' && <button type="button" className="btn btn-secondary" disabled={isSaving} onClick={() => run(() => markDepositReported(order, person))}>Customer Says It Is Sent</button>}
          {isCancelled && total > paid && <button type="button" className="btn btn-secondary" onClick={() => open('late', '')}>Money Arrived After Cancelling</button>}
          {canRefund && <button type="button" className="btn btn-secondary" onClick={() => open('refund', isCancelled ? held : '')}>Give Money Back</button>}
        </div>
      )}
      {form && (
        <form onSubmit={save} style={{ display: 'grid', gap: '10px', background: '#f8fafc', padding: '12px', borderRadius: '10px' }}>
          <p style={{ fontWeight: 600 }}>{form.kind === 'refund'
            ? 'First send the money yourself from your bank, wallet or cash box. Send it only to the account it came from. Then write it down here.'
            : 'First look into your bank or wallet account. A screenshot can be false.'}</p>
          <label>Amount (PKR)<input type="number" min="1" max={form.kind === 'refund' ? held : form.kind === 'late' ? total - paid : left} step="1" required style={inputStyle} value={form.amount} onChange={set('amount')} /></label>
          <label>{form.kind === 'refund' ? 'How you sent it' : 'How it arrived'}
            <select style={inputStyle} value={form.method} onChange={set('method')}>{PAYMENT_WAYS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          </label>
          {form.method !== 'cash' && <label>Transaction ID<input type="text" required maxLength={60} style={inputStyle} value={form.reference} onChange={set('reference')} /></label>}
          {form.kind === 'refund' && <label>Reason<input type="text" required minLength={3} maxLength={200} placeholder="e.g. Customer cancelled in time" style={inputStyle} value={form.reason} onChange={set('reason')} /></label>}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="submit" className="btn btn-primary" disabled={isSaving}>{form.kind === 'refund' ? 'I Have Sent the Money' : 'The Money Has Arrived'}</button>
            <button type="button" className="btn btn-secondary" onClick={() => { setForm(null); setProblem(''); }}>Close</button>
          </div>
        </form>
      )}
    </section>
  );
};

export default PaymentPanel;
