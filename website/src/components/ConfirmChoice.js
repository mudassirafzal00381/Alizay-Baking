// How a guest is asked if the order is real, instead of a code by SMS
const ConfirmChoice = ({ value, onChange, trap, onTrap }) => (
  <>
    <div className="choices" role="radiogroup" aria-label="How may we confirm it?">
      {[['call', 'Phone call'], ['whatsapp', 'WhatsApp']].map(([way, label]) => <label key={way}><input type="radio" name="confirm" value={way} checked={value === way} onChange={() => onChange(way)} />{label}</label>)}
    </div>
    {/* People do not see this field. Programs that fill in everything do, and are refused. */}
    <div className="trap" aria-hidden="true"><label>Leave this empty<input type="text" tabIndex={-1} autoComplete="off" value={trap} onChange={(event) => onTrap(event.target.value)} /></label></div>
  </>
);
export default ConfirmChoice;
