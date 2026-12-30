import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { Loader2, Plus, Trash, X } from 'lucide-react';
import { db } from '../firebase/config';
import { buildManualOrder, checkManualOrder, getFormTotal, newOrderKey, placeManualOrder, slotLoad } from '../services/manualOrder';
import { perUnit, soldByWeight } from '../../customer-app/src/utils/units.js';
import { isInStock, todayString, toNumber } from '../utils/format';
import { areaPrice } from '../../customer-app/src/utils/shopWords.js';
import { areasOf } from '../../customer-app/src/utils/delivery.js';
import { CHANNELS, SOURCES } from '../utils/orderSource';

const inputStyle = { width: '100%', padding: '9px', border: '1px solid #cbd5e1', borderRadius: '8px', outline: 'none', background: 'white', fontFamily: 'Outfit' };
const EMPTY_ITEM = { productId: '', quantity: '1', pounds: '1', name: '', price: '', message: '' };

const Field = ({ label, children }) => (
  <label style={{ display: 'block' }}>
    <span style={{ display: 'block', marginBottom: '4px', fontWeight: '500', fontSize: '0.85rem' }}>{label}</span>
    {children}
  </label>
);

const fetchMenu = async () => {
  const snapshot = await getDocs(collection(db, 'products'));
  return snapshot.docs.map(item => ({ id: item.id, ...item.data() }))
    .filter(product => isInStock(product) && toNumber(product.price) > 0)
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));
};

// An order from WhatsApp, a phone call or somebody in the shop, typed in by the bakery
const fetchShop = async () => (await getDoc(doc(db, 'settings', 'global'))).data() || {};

const AddOrderForm = ({ orders = [], onClose, onAdded }) => {
  const { data: products = [], isLoading, isError } = useQuery({ queryKey: ['order_menu'], queryFn: fetchMenu });
  const shop = useQuery({ queryKey: ['order_shop'], queryFn: fetchShop });
  const areas = areasOf(shop.data);
  const [form, setForm] = useState({
    channel: '', userName: '', userPhone: '', fulfillmentType: 'pickup', deliveryAddress: '', deliveryCity: 'Rawalpindi',
    deliveryArea: '', landmark: '', mapLink: '', slot: '',
    deliveryDate: todayString(), deliveryTime: '', specialInstructions: '', bakeryNotes: '', items: [{ ...EMPTY_ITEM, id: 1 }],
  });
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState('');
  const busy = useRef(false); // state updates too late to stop a double-click
  const attempt = useRef({ content: '', key: '' });
  const nextId = useRef(2);

  const set = (key) => (e) => setForm(prev => ({ ...prev, [key]: e.target.value }));
  const setItem = (id, key) => (e) => setForm(prev => ({
    ...prev, items: prev.items.map(item => (item.id === id ? { ...item, [key]: e.target.value } : item)),
  }));
  const addItem = () => {
    const id = nextId.current;
    nextId.current += 1;
    setForm(prev => ({ ...prev, items: [...prev.items, { ...EMPTY_ITEM, id }] }));
  };
  const removeItem = (id) => setForm(prev => ({ ...prev, items: prev.items.filter(item => item.id !== id) }));

  const amount = getFormTotal(form, products, shop.data);
  const slots = slotLoad(shop.data, orders, form.deliveryDate);

  const save = async (e) => {
    e.preventDefault();
    if (busy.current) return;
    const found = checkManualOrder(form, products, todayString());
    setProblem(found || '');
    if (found) return;
    busy.current = true;
    setIsSaving(true);
    try {
      const order = buildManualOrder(form, products, shop.data);
      // Trying again keeps the key; a changed order is a new one
      const content = JSON.stringify(order);
      if (attempt.current.content !== content) attempt.current = { content, key: newOrderKey() };
      const { orderNumber } = await placeManualOrder(order, attempt.current.key);
      onAdded(orderNumber);
    } catch (error) {
      setProblem(error.message);
      busy.current = false;
      setIsSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={() => !isSaving && onClose()} style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(5px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '20px' }}>
      <form onSubmit={save} noValidate aria-label="Add order" onClick={(e) => e.stopPropagation()} style={{ background: 'white', borderRadius: '16px', padding: '2rem', width: '100%', maxWidth: '700px', maxHeight: '90vh', overflowY: 'auto', fontFamily: 'Outfit', display: 'grid', gap: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '1.35rem', margin: 0 }}>Add Order</h2>
          <button type="button" aria-label="Close" disabled={isSaving} onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}><X size={24} /></button>
        </div>

        <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
          <legend style={{ fontWeight: '500', fontSize: '0.85rem', marginBottom: '6px' }}>Where did this order come from?</legend>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            {CHANNELS.map(channel => (
              <label key={channel} style={{ display: 'flex', gap: '6px', alignItems: 'center', cursor: 'pointer', padding: '8px 14px', borderRadius: '8px', background: SOURCES[channel].background, color: SOURCES[channel].color, border: `2px solid ${form.channel === channel ? SOURCES[channel].color : 'transparent'}` }}>
                <input type="radio" name="channel" value={channel} checked={form.channel === channel} onChange={set('channel')} />
                <span aria-hidden="true">{SOURCES[channel].emoji}</span> {SOURCES[channel].label}
              </label>
            ))}
          </div>
        </fieldset>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
          <Field label="Customer name"><input style={inputStyle} value={form.userName} maxLength={100} onChange={set('userName')} /></Field>
          <Field label={form.channel === 'walk_in' ? 'Mobile number (optional)' : 'Mobile number'}>
            <input style={inputStyle} type="tel" placeholder="0300-1234567" value={form.userPhone} onChange={set('userPhone')} />
          </Field>
        </div>

        <div style={{ display: 'grid', gap: '0.75rem' }}>
          <strong style={{ fontSize: '0.95rem' }}>Items</strong>
          {isLoading && <div>Loading the menu...</div>}
          {isError && <div role="alert" style={{ color: '#ef4444' }}>The menu could not be loaded. Close this window and try again.</div>}
          {shop.isError && <div role="alert" style={{ color: '#ef4444' }}>The delivery charges could not be loaded. Close this window and try again.</div>}
          {form.items.map((item, index) => {
            const product = products.find(({ id }) => id === item.productId);
            return (
              <div key={item.id} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem', padding: '0.75rem', background: '#f8fafc', borderRadius: '10px' }}>
                <Field label={`Product ${index + 1}`}>
                  <select style={inputStyle} value={item.productId} onChange={setItem(item.id, 'productId')}>
                    <option value="">Choose...</option>
                    <option value="custom">✏️ Special item (not on the menu)</option>
                    {products.map((one) => <option key={one.id} value={one.id}>{one.name} (PKR {toNumber(one.price).toLocaleString()} {perUnit(one)})</option>)}
                  </select>
                </Field>
                {item.productId === 'custom' && <>
                  <Field label="Item name"><input style={inputStyle} value={item.name} maxLength={100} onChange={setItem(item.id, 'name')} /></Field>
                  <Field label="Price of one (PKR)"><input style={inputStyle} type="number" min="1" value={item.price} onChange={setItem(item.id, 'price')} /></Field>
                </>}
                {product && soldByWeight(product) && (
                  <Field label="Weight (lb)"><input style={inputStyle} type="number" min="0.5" step="0.5" value={item.pounds} onChange={setItem(item.id, 'pounds')} /></Field>
                )}
                <Field label="Quantity"><input style={inputStyle} type="number" min="1" max="100" value={item.quantity} onChange={setItem(item.id, 'quantity')} /></Field>
                <Field label="Message on cake"><input style={inputStyle} value={item.message} maxLength={300} onChange={setItem(item.id, 'message')} /></Field>
                {form.items.length > 1 && (
                  <button type="button" aria-label={`Remove product ${index + 1}`} onClick={() => removeItem(item.id)} style={{ alignSelf: 'end', justifySelf: 'start', background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '9px' }}><Trash size={18} /></button>
                )}
              </div>
            );
          })}
          <button type="button" className="btn btn-secondary" onClick={addItem} disabled={form.items.length >= 50} style={{ justifySelf: 'start', display: 'flex', alignItems: 'center', gap: '6px' }}><Plus size={16} /> Add another item</button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
          <Field label="Delivery or pickup">
            <select style={inputStyle} value={form.fulfillmentType} onChange={set('fulfillmentType')}>
              <option value="pickup">🏪 Bakery Pickup</option>
              <option value="delivery">🚚 Home Delivery</option>
            </select>
          </Field>
          {form.fulfillmentType === 'delivery' && <>
            <Field label="Address"><input style={inputStyle} value={form.deliveryAddress} maxLength={500} onChange={set('deliveryAddress')} /></Field>
            <Field label="City"><input style={inputStyle} value={form.deliveryCity} maxLength={100} onChange={set('deliveryCity')} /></Field>
            {areas.length > 0 && (
              <Field label="Area">
                <select style={inputStyle} value={form.deliveryArea} onChange={set('deliveryArea')}>
                  <option value="">Not in the list (usual price)</option>
                  {areas.map((area) => <option key={area.name} value={area.name}>{area.name} ({areaPrice(area)})</option>)}
                </select>
              </Field>
            )}
            <Field label="Landmark (optional)"><input style={inputStyle} value={form.landmark} maxLength={150} placeholder="Opposite the school" onChange={set('landmark')} /></Field>
            <Field label="Google Maps link (optional)"><input style={inputStyle} value={form.mapLink} maxLength={1000} onChange={set('mapLink')} /></Field>
          </>}
          <Field label="Date"><input style={inputStyle} type="date" min={todayString()} value={form.deliveryDate} onChange={set('deliveryDate')} /></Field>
          {slots.length > 0 && (
            <Field label="Time slot">
              <select style={inputStyle} value={form.slot} onChange={set('slot')}>
                <option value="">Another time</option>
                {slots.map(({ id, label, count, limit }) => <option key={id} value={id}>{label} ({count}{limit > 0 ? ` of ${limit}` : ''} {limit !== 1 && (limit > 0 || count !== 1) ? 'orders' : 'order'})</option>)}
              </select>
            </Field>
          )}
          {!form.slot && <Field label="Time"><input style={inputStyle} placeholder="05:30 PM" value={form.deliveryTime} maxLength={60} onChange={set('deliveryTime')} /></Field>}
          <Field label="Note from customer"><input style={inputStyle} value={form.specialInstructions} maxLength={2000} onChange={set('specialInstructions')} /></Field>
          <Field label="Notes for the baking team"><input style={inputStyle} value={form.bakeryNotes} maxLength={2000} onChange={set('bakeryNotes')} /></Field>
        </div>

        <div style={{ fontWeight: '700' }}>
          {amount
            ? <>Total: PKR {amount.total.toLocaleString()} <span style={{ fontWeight: '400', fontSize: '0.85rem', color: '#64748b' }}>{amount.deliveryFee > 0 ? `(delivery charges PKR ${amount.deliveryFee} included)` : ''}</span></>
            : 'Total: choose the items first'}
        </div>
        {problem && <div role="alert" style={{ color: '#b91c1c', background: 'rgba(239, 68, 68, 0.08)', padding: '10px', borderRadius: '8px' }}>{problem}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
          <button type="button" className="btn btn-secondary" disabled={isSaving} onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={isSaving || isLoading || isError || shop.isLoading || shop.isError}>
            {isSaving ? <Loader2 className="animate-spin" size={16} /> : 'Save Order'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddOrderForm;
