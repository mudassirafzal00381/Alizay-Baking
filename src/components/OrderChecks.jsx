import { useState } from 'react';
import { useAccess } from '../context/access';
import { markPhoneChecked } from '../services/payments';
import { needsCall, riskSigns } from '../utils/riskSigns';

export const RiskBadge = ({ order, orders }) => {
  const signs = riskSigns(order, orders);
  return signs.length === 0 ? null : (
    <span title={signs.join('\n')} style={{ background: '#fef3c7', color: '#92400e', padding: '2px 8px', borderRadius: '10px', fontSize: '0.7rem', fontWeight: 700, whiteSpace: 'nowrap' }}>⚠️ Check</span>
  );
};

// Signs of a fake order. The person decides, not the computer.
const OrderChecks = ({ order, orders }) => {
  const { person } = useAccess();
  const [isSaving, setIsSaving] = useState(false);
  const signs = riskSigns(order, orders);
  if (signs.length === 0) return null;
  const save = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await markPhoneChecked(order, person);
    } catch (error) {
      console.error('Phone check:', error);
      alert('Failed to save. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };
  return (
    <div role="note" aria-label="Please check" style={{ background: '#fffbeb', borderLeft: '3px solid #f59e0b', padding: '10px', fontSize: '0.85rem', color: '#92400e' }}>
      <strong>Please check before baking:</strong>
      <ul style={{ margin: '4px 0 0', paddingLeft: '18px' }}>{signs.map((sign) => <li key={sign}>{sign}</li>)}</ul>
      {needsCall(order) && <button type="button" className="btn btn-secondary" style={{ marginTop: '8px', padding: '4px 10px', fontSize: '0.8rem' }} disabled={isSaving} onClick={save}>I have called this number</button>}
    </div>
  );
};

export default OrderChecks;
