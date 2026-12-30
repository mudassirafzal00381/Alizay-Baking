import { useRef, useState } from 'react';
import { CheckCircle2, Loader2, ShoppingBag } from 'lucide-react';
import { useAccess } from '../context/access';
import { oneFee } from '../../customer-app/src/utils/pricing.js';
import { FACTS } from '../../customer-app/src/utils/shopFacts.js';
import { convertRequest } from '../services/customOrders';
import { useShop } from '../services/shop';
import { getInitialWeight } from '../utils/customOrder';
import { todayString } from '../utils/format';

const inputStyle = { width: '100%', padding: '9px', border: '1px solid #cbd5e1', borderRadius: '8px', outline: 'none', background: 'white' };

const Field = ({ label, wide, children }) => (
  <label style={{ display: 'block', gridColumn: wide ? 'span 2' : undefined }}>
    <span style={{ display: 'block', marginBottom: '4px', fontWeight: '500' }}>{label}</span>
    {children}
  </label>
);

// Used by the Custom Orders and Messages pages. Give it `key={request.id}` so that
// one customer's address and date never carry over to the next request.
const ConvertOrderForm = ({ request, onBack, onDone, onBusyChange }) => {
  const { person } = useAccess();
  const [form, setForm] = useState({
    price: request.quotePrice ? String(request.quotePrice) : '',
    weight: getInitialWeight(request),
    fulfillment: request.fulfillmentType === 'pickup' ? 'pickup' : 'delivery', // what the customer has asked for
    address: [request.venue, request.deliveryAddress, request.landmark, request.deliveryArea].filter(Boolean).join(', '),
    city: FACTS.area,
    deliveryCharges: null, // until somebody types: the charge from Settings
    date: /^\d{4}-\d{2}-\d{2}$/.test(request.deliveryDate || '') ? request.deliveryDate : '',
    timeSlot: request.deliveryTime || '12 PM - 3 PM',
    paymentMethod: 'cod',
    notes: ''
  });
  const shop = useShop();
  const charges = form.fulfillment === 'pickup' ? '0' : form.deliveryCharges ?? (shop.isPending ? '' : String(oneFee(shop.data).fee));
  const [isConverting, setIsConverting] = useState(false);
  const busy = useRef(false); // state updates too late to stop a double-click

  const set = (key) => (e) => setForm(prev => ({ ...prev, [key]: e.target.value }));
  const setFulfillment = (e) => {
    const fulfillment = e.target.value;
    setForm(prev => ({ ...prev, fulfillment, deliveryCharges: null }));
  };

  const handleConvert = async () => {
    if (busy.current) return;
    busy.current = true;
    setIsConverting(true);
    onBusyChange?.(true);
    try {
      const orderId = await convertRequest(request, { ...form, deliveryCharges: charges }, person);
      alert('Order created successfully!');
      onDone(orderId);
    } catch (error) {
      console.error('Convert order:', error);
      alert(error.code ? 'Failed to convert order. Please try again.' : error.message);
    } finally {
      busy.current = false;
      setIsConverting(false);
      onBusyChange?.(false);
    }
  };

  const isPickup = form.fulfillment === 'pickup';

  return (
    <div style={{ width: '100%', fontSize: '0.9rem' }}>
      <h3 style={{ fontWeight: 'bold', fontSize: '1.1rem', marginBottom: '1.25rem', color: '#10b981', display: 'flex', alignItems: 'center', gap: '6px' }}>
        <ShoppingBag size={18} /> Convert to Formal Bakery Order
      </h3>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
        <Field label="Final Price (PKR)">
          <input type="number" min="1" style={inputStyle} value={form.price} onChange={set('price')} />
        </Field>
        <Field label="Final Weight">
          <input type="text" placeholder="e.g. 2 lb" style={inputStyle} value={form.weight} onChange={set('weight')} />
        </Field>
        <Field label="Fulfillment Option">
          <select style={inputStyle} value={form.fulfillment} onChange={setFulfillment}>
            <option value="delivery">Home Delivery</option>
            <option value="pickup">Bakery Pickup</option>
          </select>
        </Field>
        <Field label="Delivery Charges (PKR)">
          <input type="number" min="0" style={{ ...inputStyle, background: isPickup ? '#f1f5f9' : 'white' }} value={charges} disabled={isPickup || shop.isPending} onChange={set('deliveryCharges')} />
        </Field>
        {!isPickup && (
          <>
            <Field label="Delivery Address" wide>
              <input type="text" style={inputStyle} value={form.address} onChange={set('address')} />
            </Field>
            <Field label="City">
              <input type="text" style={inputStyle} value={form.city} onChange={set('city')} />
            </Field>
          </>
        )}
        <Field label="Delivery/Pickup Date">
          <input type="date" min={todayString()} style={inputStyle} value={form.date} onChange={set('date')} />
        </Field>
        <Field label="Time Slot">
          <input type="text" placeholder="e.g. 12 PM - 3 PM" style={inputStyle} value={form.timeSlot} onChange={set('timeSlot')} />
        </Field>
        <Field label="Payment Method">
          <select style={inputStyle} value={form.paymentMethod} onChange={set('paymentMethod')}>
            <option value="cod">Cash on Delivery (COD)</option>
          </select>
        </Field>
        <Field label="Notes for the baking team" wide>
          <textarea rows="2" style={inputStyle} value={form.notes} onChange={set('notes')} />
        </Field>
      </div>
      <div style={{ display: 'flex', gap: '1rem' }}>
        <button
          type="button"
          className="btn"
          style={{ flex: 1, background: '#f1f5f9', border: 'none', cursor: 'pointer', color: '#475569' }}
          onClick={onBack}
          disabled={isConverting}
        >
          Back
        </button>
        <button
          type="button"
          className="btn btn-primary"
          style={{ flex: 2, background: '#10b981', display: 'flex', justifyContent: 'center', gap: '8px' }}
          onClick={handleConvert}
          disabled={isConverting || (!isPickup && charges === '')} // never a free delivery by accident
        >
          {isConverting ? <Loader2 className="animate-spin" size={18} /> : <><CheckCircle2 size={18} /> Confirm & Create Order</>}
        </button>
      </div>
    </div>
  );
};

export default ConvertOrderForm;
