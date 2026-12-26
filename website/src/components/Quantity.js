'use client';
const Quantity = ({ label, value, onChange, min = 1 }) => (
  <div className="quantity" role="group" aria-label={label}>
    <span>{label}</span>
    <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="One less">−</button>
    <output aria-live="polite">{value}</output>
    <button type="button" onClick={() => onChange(value + 1)} disabled={value >= 100} aria-label="One more">+</button>
  </div>
);
export default Quantity;
