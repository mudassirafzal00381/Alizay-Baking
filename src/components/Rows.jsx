import { Plus, Trash2 } from 'lucide-react';
import { inputStyle, labelStyle, rowStyle } from './rowStyles';

// Rows of small fields in Settings. `fields`: [key, label, type, placeholder, most letters]
const Rows = ({ title, hint, rows, fields, empty, addLabel, onChange }) => (
  <div style={{ marginBottom: '1.75rem' }}>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
      <h3 style={{ margin: 0 }}>{title}</h3>
      <button type="button" className="btn btn-secondary" style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', padding: '0.5rem 1rem', fontSize: '0.9rem' }} onClick={() => onChange([...rows, empty])}><Plus size={16} /> {addLabel}</button>
    </div>
    <p style={{ margin: '0.5rem 0 1rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>{hint}</p>
    {rows.map((row, index) => (
      <div key={index} style={rowStyle}>
        {fields.map(([key, label, type, placeholder, most = 100]) => (
          <label key={key} style={labelStyle}>{label}
            <input
              type={type} min={type === 'number' ? 0 : undefined} aria-label={`${label} ${index + 1}`} className="glass" style={inputStyle}
              value={row[key] ?? ''} placeholder={placeholder} maxLength={type === 'text' ? most : undefined}
              onChange={(e) => onChange(rows.map((old, i) => (i === index ? { ...old, [key]: e.target.value } : old)))}
            />
          </label>
        ))}
        <button type="button" title={`Delete ${addLabel.replace('Add ', '')} ${index + 1}`} onClick={() => onChange(rows.filter((_, i) => i !== index))} style={{ justifySelf: 'start', display: 'flex', padding: '0.65rem', borderRadius: '8px', border: '1px solid #FF3B30', background: 'rgba(255, 59, 48, 0.1)', color: '#FF3B30', cursor: 'pointer' }}><Trash2 size={18} /></button>
      </div>
    ))}
  </div>
);
export default Rows;
