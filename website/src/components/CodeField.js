'use client';
import Field from './Field';

const CodeField = ({ check, onAgain }) => (
  <div className="code">
    <Field label={`Code from the SMS to ${check.sentTo}`} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={check.code} onChange={(e) => check.setCode(e.target.value.replace(/\D/g, ''))} autoFocus />
    <button type="button" onClick={onAgain}>Send a new code</button>
  </div>
);
export default CodeField;
