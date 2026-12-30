import { useState } from 'react';
import { sendQuote } from '../services/customOrders';
import { quoteLink } from '../utils/whatsapp';

// A guest has no chat. The price is saved, so that the customer sees it with the order number,
// and WhatsApp opens with a ready message. Nothing is sent before somebody presses Send there.
const GuestQuote = ({ request }) => {
  const [price, setPrice] = useState(request.quotePrice ? String(request.quotePrice) : '');
  const [saved, setSaved] = useState(request.quotePrice || 0);
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState('');
  const save = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    setProblem('');
    try {
      setSaved(await sendQuote(request, price));
    } catch (error) {
      setProblem(error.code ? 'Failed to save. Please try again.' : error.message);
    } finally {
      setIsSaving(false);
    }
  };
  const link = quoteLink(request, saved);
  return (
    <section aria-label="Guest" style={{ background: '#fffbeb', borderLeft: '3px solid #f59e0b', padding: '10px', marginBottom: '1.5rem', fontSize: '0.9rem', color: '#92400e' }}>
      <strong>This customer has no account, so there is no chat.</strong> Please confirm by {request.confirmBy === 'whatsapp' ? 'WhatsApp' : 'phone call'}: {request.userPhone}
      {!request.convertedOrderId && (
        <form onSubmit={save} style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px', alignItems: 'end' }}>
          <label>Your Price (PKR)<input type="number" min="1" value={price} onChange={(e) => setPrice(e.target.value)} style={{ display: 'block', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '8px', font: 'inherit' }} /></label>
          <button type="submit" className="btn btn-secondary" disabled={isSaving}>Save Price</button>
        </form>
      )}
      {problem && <p role="alert" style={{ color: '#b91c1c' }}>{problem}</p>}
      {request.confirmBy === 'whatsapp' && link && <p style={{ marginTop: '8px' }}><a href={link} target="_blank" rel="noopener noreferrer">{saved ? 'Open WhatsApp with this price' : 'Open WhatsApp'}</a></p>}
    </section>
  );
};
export default GuestQuote;
