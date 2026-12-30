'use client';
import { setWay } from '../lib/client/cart';

// Delivery or pickup. The cart and the checkout share the answer; until then no fee is added.
// The custom cake form has its own answer (`remember`).
const WayChoice = ({ value, onChange, problem, remember = setWay }) => (
  <fieldset role="radiogroup" aria-invalid={Boolean(problem)} tabIndex={-1} className="way">
    <legend>How would you like to get it?</legend>
    <div className="choices">
      {[['delivery', 'Home delivery'], ['pickup', 'I collect it']].map(([way, label]) => <label key={way}><input type="radio" name="type" value={way} checked={value === way} onChange={() => { remember(way); onChange?.(way); }} />{label}</label>)}
    </div>
    {problem && <p className="problem">{problem}</p>}
  </fieldset>
);
export default WayChoice;
