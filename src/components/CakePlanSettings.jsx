import { estimateFor, planCake } from '../../customer-app/src/utils/cakePlan.js';
import { planFields, prepareCakePlan } from '../utils/cakePlanSettings';

const box = { width: '100%', marginTop: '0.5rem', padding: '0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', outline: 'none' };
const muted = { fontSize: '0.9rem', color: 'var(--color-text-muted)' };
const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '1rem', marginBottom: '1rem' };

// How the website turns guests into pounds, tiers and an estimate, and what it says about answers
const CakePlanSettings = ({ settings, setSettings }) => {
  const plan = planFields(settings);
  const set = (key, value) => setSettings({ ...settings, [key]: value });
  const field = (label, value, onChange, props) => <label key={label} style={muted}>{label}<input type="number" min="0" value={value} onChange={(e) => onChange(e.target.value)} className="glass" style={box} {...props} /></label>;
  const { data } = prepareCakePlan(settings);
  const now = data && { ...settings, ...data, showEstimate: true };
  const example = now && planCake(now, { guests: 35 });
  const price = example && estimateFor(now, example);
  return (
    <div style={{ marginBottom: '2rem', borderTop: '1px solid var(--glass-border)', paddingTop: '2rem' }}>
      <h3 style={{ marginBottom: '0.5rem' }}>Custom Cake Calculator</h3>
      <p style={{ ...muted, marginBottom: '1rem' }}>The website uses this to suggest weight and tiers for the number of guests.</p>
      <div style={grid}>
        {field('One Pound Is Enough for: From (people)', plan.servingsFrom, (value) => set('servingsFrom', value))}
        {field('To (people)', plan.servingsTo, (value) => set('servingsTo', value))}
        {field('Price of One More Tier (PKR)', settings.extraTierPrice || '', (value) => set('extraTierPrice', value), { placeholder: 'Empty: no extra charge' })}
      </div>
      <div style={grid}>
        {plan.tierPounds.map((pounds, i) => field(`${i + 2} Tiers From (lb)`, pounds, (value) => set('tierPounds', plan.tierPounds.map((old, at) => (at === i ? value : old)))))}
      </div>
      <label style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', marginBottom: '0.5rem' }}>
        <input type="checkbox" checked={settings.showEstimate === true} onChange={(e) => set('showEstimate', e.target.checked)} />
        My prices per pound above are right: show customers an estimate
      </label>
      {example && <p style={{ ...muted, marginBottom: '1rem' }}>Example for 35 guests: {example.pounds} lb, {example.tiers} {example.tiers === 1 ? 'tier' : 'tiers'}{price ? `, PKR ${price.low.toLocaleString()} to ${price.high.toLocaleString()}` : ''}. Customers read "Estimate - final price confirmed before baking".</p>}
      <div style={grid}>
        {field('We Reply Within (hours)', settings.replyWithin || '', (value) => set('replyWithin', value), { placeholder: 'Empty: no promise' })}
        <label style={muted}>Contact for Weddings and Events<input type="text" maxLength={100} value={settings.eventContact || ''} placeholder="Name and number (empty: not shown)" onChange={(e) => set('eventContact', e.target.value)} className="glass" style={box} /></label>
      </div>
    </div>
  );
};
export default CakePlanSettings;
