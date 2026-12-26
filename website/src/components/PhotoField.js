'use client';
import { useId, useState } from 'react';
import { preparePhoto } from '../lib/client/photo';

const PhotoField = ({ label, value, onChange }) => {
  const id = useId();
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const pick = async (event) => {
    const [file] = event.target.files;
    event.target.value = ''; // the same photo can be chosen again
    if (!file) return;
    setBusy(true);
    setProblem('');
    try { onChange(await preparePhoto(file)); } catch (error) { setProblem(error.message); } finally { setBusy(false); }
  };
  return (
    <div className="photo-field">
      <label htmlFor={id}><span>{label} <small>(optional)</small></span></label>
      <input id={id} type="file" accept="image/*" onChange={pick} disabled={busy} />
      {/* a picture from the customer's own phone: there is nothing to optimise */}
      {value && <p><img src={value} alt="Your picture" width={96} height={96} /><button type="button" onClick={() => onChange(null)}>Remove picture</button></p>}
      <p role="alert" className="problem">{problem}</p>
      <p role="status" className="help">{busy && 'Getting the picture ready...'}</p>
    </div>
  );
};
export default PhotoField;
