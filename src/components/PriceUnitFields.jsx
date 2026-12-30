import { MAX_IN_BOX, PRICE_UNITS } from '../../customer-app/src/utils/units.js';

const hint = { fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '4px', display: 'block' };

// What the price of a product is for, in the add and the edit window. Customers see it behind
// every price, and "Per lb" makes the app and the website ask for a weight.
const PriceUnitFields = ({ product, onChange }) => (
  <>
    <div className="form-group">
      <label>Price Is For *</label>
      <select required aria-label="Price Unit" value={product.priceUnit || ''} onChange={(e) => onChange({ ...product, priceUnit: e.target.value })}>
        <option value="">Choose...</option>
        {PRICE_UNITS.map(([unit, label]) => <option key={unit} value={unit}>{label}</option>)}
      </select>
      <span style={hint}>Customers see this next to the price. &quot;Per lb&quot; is for cakes that are ordered by weight.</span>
    </div>
    {product.priceUnit === 'box' && (
      <div className="form-group">
        <label>How Many in One Box *</label>
        <input type="number" min="2" max={MAX_IN_BOX} step="1" required aria-label="How Many in One Box" value={product.unitCount || ''} placeholder="e.g. 6" onChange={(e) => onChange({ ...product, unitCount: e.target.value })} />
      </div>
    )}
  </>
);
export default PriceUnitFields;
