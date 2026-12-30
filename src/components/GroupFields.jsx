import { flavourChoicesOf } from '../../customer-app/src/utils/cakeChoices.js';
import { flavoursOf, occasionsOf, OCCASIONS, sameName, uniqueNames } from '../../customer-app/src/utils/occasions.js';

const checkRow = { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '8px', margin: 0, cursor: 'pointer', fontWeight: 400 };
const hint = { fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '4px', display: 'block' };

// The occasions and flavours of a product, in the add and the edit window. `names`: the occasions
// of the page Occasions. One that the product has stays in the list, also when it is switched off.
const GroupFields = ({ product, names, onChange }) => {
  const chosen = occasionsOf(product);
  const all = uniqueNames([...(names.length > 0 ? names : OCCASIONS.map(([name]) => name)), ...chosen]);
  const has = (name) => chosen.some((one) => sameName(one, name));
  // `occasion` is the older field: the first one, for copies of the app that only know that
  const save = (occasions) => onChange({ ...product, occasions, occasion: occasions[0] || '' });
  return (
    <>
      <div className="form-group">
        <label style={checkRow}><input type="checkbox" style={{ width: 'auto' }} checked={product.ownWork === true} onChange={(e) => onChange({ ...product, ownWork: e.target.checked })} />We made this cake ourselves, and the photo is ours</label>
        <span style={hint}>Then it is shown as an example beside the custom cake form on the website.</span>
      </div>
      <div className="form-group">
        <label style={checkRow}><input type="checkbox" style={{ width: 'auto' }} checked={product.bestseller === true} onChange={(e) => onChange({ ...product, bestseller: e.target.checked })} />This is one of the products we really sell most</label>
        <span style={hint}>From three products on, the first page of the website shows them as "Our bestsellers".</span>
      </div>
      <div className="form-group">
        <label>Occasions (Optional)</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px' }}>
          {all.map((name) => <label key={name} style={checkRow}><input type="checkbox" style={{ width: 'auto' }} checked={has(name)} onChange={(e) => save(e.target.checked ? all.filter((one) => has(one) || one === name) : chosen.filter((one) => !sameName(one, name)))} />{name}</label>)}
        </div>
        <span style={hint}>Tick every occasion it suits. Customers find it there. Cakes with an occasion can be booked long before.</span>
      </div>
      <div className="form-group">
        <label>Flavours (Optional)</label>
        <input type="text" aria-label="Flavours" maxLength={200} value={product.flavourText ?? flavoursOf(product).join(', ')} placeholder="e.g. Chocolate, Nutella" onChange={(e) => onChange({ ...product, flavourText: e.target.value })} />
        <span style={hint}>Separate them with a comma. Only what the product really tastes of.</span>
      </div>
      <div className="form-group">
        <label>Flavours or Fillings to Choose From (Optional)</label>
        <input type="text" aria-label="Flavour choices" maxLength={300} value={product.choiceText ?? flavourChoicesOf(product).join(', ')} placeholder="e.g. Chocolate, Vanilla, Red Velvet" onChange={(e) => onChange({ ...product, choiceText: e.target.value })} />
        <span style={hint}>The customer has to pick one of them on the website, at the same price. Empty: there is nothing to choose.</span>
      </div>
    </>
  );
};
export default GroupFields;
