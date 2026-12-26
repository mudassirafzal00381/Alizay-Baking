import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { X } from 'lucide-react';
import { db } from '../firebase/config';
import { alertsAreOn, notifyBrowser, playSound, prepareAlerts } from '../utils/alerts';
import { toDate } from '../utils/format';
import { sourceLabel } from '../utils/orderSource';
import { orderCode } from '../utils/orderStatus';
import SourceBadge from './SourceBadge';

const LISTS = [
  { name: 'orders', title: 'New order', path: (item) => `/orders?search=${item.id}` },
  { name: 'customOrders', title: 'New custom cake request', path: () => '/custom-orders' },
];

// Tells the bakery about new orders on every page: a card, a sound and a browser notification
const OrderAlerts = () => {
  const [cards, setCards] = useState([]);
  const navigate = useNavigate();

  useEffect(() => prepareAlerts(), []);

  useEffect(() => {
    const stops = LISTS.map(({ name, title, path }) => {
      let newest = null; // creation time of the newest order seen so far
      const told = new Set();
      return onSnapshot(query(collection(db, name), orderBy('createdAt', 'desc'), limit(20)), (snapshot) => {
        const items = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
        const timeOf = (item) => toDate(item.createdAt)?.getTime() ?? 0;
        const isFirst = newest === null;
        // Comparing times, not only IDs: a deleted order brings an older one back into this list
        const fresh = isFirst ? [] : items.filter(item => timeOf(item) >= newest && !told.has(item.id));
        items.forEach(item => told.add(item.id));
        newest = Math.max(newest ?? 0, ...items.map(timeOf));
        // Orders the bakery made itself are not news
        const news = fresh.filter(item => item.source !== 'admin' && !item.customOrderId).map(item => ({ item, title, path: path(item) }));
        if (news.length === 0) return;
        setCards(previous => [...news, ...previous].slice(0, 3));
        if (!alertsAreOn()) return;
        playSound();
        news.forEach(({ item, path: target }) => notifyBrowser(
          `${title} ${orderCode(item)}`, `${item.userName || 'Customer'} · ${sourceLabel(item)}`, item.id, () => navigate(target)
        ));
      }, (error) => console.error(`Error listening for new ${name}:`, error));
    });
    return () => stops.forEach(stop => stop());
  }, [navigate]);

  const close = (id) => setCards(previous => previous.filter(({ item }) => item.id !== id));

  return (
    <div role="status" aria-live="polite" style={{ position: 'fixed', right: '1rem', bottom: '1rem', zIndex: 1500, display: 'grid', gap: '0.75rem', width: 'min(320px, calc(100vw - 2rem))' }}>
      {cards.map(({ item, title, path }) => (
        <div key={item.id} style={{ background: 'white', borderRadius: '12px', padding: '1rem', border: '1px solid var(--color-primary)', boxShadow: '0 10px 25px rgba(0,0,0,0.15)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
            <strong>🔔 {title}</strong>
            <button type="button" aria-label="Close message" onClick={() => close(item.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}><X size={16} /></button>
          </div>
          <div style={{ margin: '6px 0 10px', fontSize: '0.9rem' }}>#{orderCode(item)} · {item.userName || 'Customer'}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <SourceBadge order={item} />
            <button type="button" className="btn btn-primary" style={{ padding: '0.35rem 0.9rem' }} onClick={() => { close(item.id); navigate(path); }}>Open</button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default OrderAlerts;
