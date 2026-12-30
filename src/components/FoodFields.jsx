import { MAX_LEAD, USUAL } from '../../customer-app/src/utils/delivery.js';
import { ALLERGENS } from '../../customer-app/src/utils/shopWords.js';

const checkRow = { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '8px', margin: 0, cursor: 'pointer', fontWeight: 400 };
const hint = { fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '4px', display: 'block' };

// Preparation time, ingredients and allergens of a product, in the add and the edit window
const FoodFields = ({ product, onChange }) => {
  const allergens = Array.isArray(product.allergens) ? product.allergens : [];
  const tick = (name) => (e) => onChange({ ...product, allergens: e.target.checked ? [...allergens, name] : allergens.filter((other) => other !== name) });
  return (
    <>
      <div className="form-group">
        <label>Preparation Time in Hours (Optional)</label>
        <input type="number" min="0" max={MAX_LEAD} step="1" aria-label="Preparation Time" value={product.leadHours || ''} placeholder="Empty: as in Settings" onChange={(e) => onChange({ ...product, leadHours: e.target.value })} />
        <span style={hint}>Customers cannot order it for sooner than this. Empty: {USUAL.lead} hours, wedding cakes {USUAL.weddingLead}, or what you set in Settings.</span>
      </div>
      <div className="form-group">
        <label>Ingredients (Optional)</label>
        <textarea aria-label="Ingredients" rows="2" maxLength={1000} value={product.ingredients || ''} placeholder="e.g. Flour, sugar, eggs, butter, cocoa" onChange={(e) => onChange({ ...product, ingredients: e.target.value })} />
      </div>
      <div className="form-group">
        <label>Contains (Allergy)</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px' }}>
          {ALLERGENS.map((name) => <label key={name} style={checkRow}><input type="checkbox" style={{ width: 'auto' }} checked={allergens.includes(name)} onChange={tick(name)} />{name}</label>)}
        </div>
      </div>
      <div className="form-group">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px' }}>
          <label style={checkRow}><input type="checkbox" style={{ width: 'auto' }} checked={product.eggless === true} onChange={(e) => onChange({ ...product, eggless: e.target.checked })} />Eggless</label>
          <label style={checkRow}><input type="checkbox" style={{ width: 'auto' }} checked={product.halal === true} onChange={(e) => onChange({ ...product, halal: e.target.checked })} />Halal ingredients</label>
        </div>
        <span style={hint}>Customers see this. Tick only what is true for every ingredient. Never use a halal logo without a licence from the Pakistan Halal Authority.</span>
      </div>
    </>
  );
};
export default FoodFields;
