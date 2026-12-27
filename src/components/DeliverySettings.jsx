import { Plus, Trash2 } from 'lucide-react';
import { MAX_LEAD } from '../../customer-app/src/utils/delivery.js';

const inputStyle = { width: '100%', marginTop: '0.4rem', padding: '0.65rem', border: '1px solid var(--glass-border)', borderRadius: '8px', outline: 'none', font: 'inherit' };
const labelStyle = { fontSize: '0.85rem', color: 'var(--color-text-muted)' };
const rowStyle = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '0.75rem', alignItems: 'end', padding: '0.75rem', marginBottom: '0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px' };

// Rows of small fields. `fields`: [key, label, type, placeholder]
const Rows = ({ title, hint, rows, fields, empty, addLabel, onChange }) => (
  <div style={{ marginBottom: '1.75rem' }}>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
      <h3 style={{ margin: 0 }}>{title}</h3>
      <button type="button" className="btn btn-secondary" style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', padding: '0.5rem 1rem', fontSize: '0.9rem' }} onClick={() => onChange([...rows, empty])}><Plus size={16} /> {addLabel}</button>
    </div>
    <p style={{ margin: '0.5rem 0 1rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>{hint}</p>
    {rows.map((row, index) => (
      <div key={index} style={rowStyle}>
        {fields.map(([key, label, type, placeholder]) => (
          <label key={key} style={labelStyle}>{label}
            <input
              type={type} min={type === 'number' ? 0 : undefined} aria-label={`${label} ${index + 1}`} className="glass" style={inputStyle}
              value={row[key] ?? ''} placeholder={placeholder} maxLength={type === 'text' ? 100 : undefined}
              onChange={(e) => onChange(rows.map((old, i) => (i === index ? { ...old, [key]: e.target.value } : old)))}
            />
          </label>
        ))}
        <button type="button" title={`Delete ${addLabel.replace('Add ', '')} ${index + 1}`} onClick={() => onChange(rows.filter((_, i) => i !== index))} style={{ justifySelf: 'start', display: 'flex', padding: '0.65rem', borderRadius: '8px', border: '1px solid #FF3B30', background: 'rgba(255, 59, 48, 0.1)', color: '#FF3B30', cursor: 'pointer' }}><Trash2 size={18} /></button>
      </div>
    ))}
  </div>
);

// Areas with their own fee, time slots with a limit, and how early custom cakes must be ordered
const DeliverySettings = ({ settings, setSettings }) => (
  <div style={{ marginBottom: '2rem', borderTop: '1px solid var(--glass-border)', paddingTop: '2rem' }}>
    <Rows
      title="Delivery Areas and Charges" addLabel="Add Area" rows={settings.deliveryZones} empty={{ name: '', fee: '', freeAbove: '' }}
      hint="Customers choose one of these areas and pay its charges. Without a list, delivery is PKR 150 everywhere and free from PKR 3,000."
      fields={[['name', 'Area', 'text', 'e.g. Saddar'], ['fee', 'Charges (PKR)', 'number', 'e.g. 150'], ['freeAbove', 'Free From (PKR)', 'number', 'Empty: never free']]}
      onChange={(deliveryZones) => setSettings({ ...settings, deliveryZones })}
    />
    <Rows
      title="Time Slots" addLabel="Add Slot" rows={settings.deliverySlots} empty={{ from: '', to: '', limit: '' }}
      hint="Customers choose one of these times for delivery and pickup. A slot closes by itself when it has the most orders for a day. Without a list, customers type a time."
      fields={[['from', 'From', 'time'], ['to', 'To', 'time'], ['limit', 'Most Orders', 'number', 'Empty: no limit']]}
      onChange={(deliverySlots) => setSettings({ ...settings, deliverySlots })}
    />
    <label style={labelStyle}>Preparation Time of Custom Cakes (hours)
      <input type="number" min="0" max={MAX_LEAD} className="glass" style={{ ...inputStyle, maxWidth: '260px', display: 'block' }} value={settings.customLeadHours ?? ''} placeholder="Empty: 24" onChange={(e) => setSettings({ ...settings, customLeadHours: e.target.value })} />
    </label>
    <p style={{ marginTop: '0.4rem', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>Customers cannot order a cake with their own design sooner than this. Every product has its own preparation time on the Products page.</p>
  </div>
);
export default DeliverySettings;
