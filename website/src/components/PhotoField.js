'use client';
import { useId, useState } from 'react';
import { PHOTO_TYPES, preparePhoto } from '../lib/client/photo';

// A picture of the customer, made small in the browser. It is sent together with the order.
const PhotoField = ({ label, value, onChange, sentWith = 'order' }) => {
  const id = useId();
  const [problem, setProblem] = useState('');
  const [progress, setProgress] = useState(null); // 0 to 100 while the picture is being prepared
  const busy = progress !== null;
  const pick = async (event) => {
    const [file] = event.target.files;
    event.target.value = ''; // the same photo can be chosen again
    if (!file) return;
    setProgress(0);
    setProblem('');
    try { onChange(await preparePhoto(file, setProgress)); } catch (error) { setProblem(error.message); } finally { setProgress(null); }
  };
  return (
    <div className="photo-field">
      <span id={`${id}-label`}>{label} <small>(optional)</small></span>
      <div className={value ? 'photo-box full' : 'photo-box'}>
        {/* a picture from the customer's own phone: there is nothing to optimise */}
        {value && <img src={value} alt="Your picture" width={112} height={112} />}
        <div>
          <input id={id} type="file" accept={PHOTO_TYPES.join(',')} onChange={pick} disabled={busy} aria-labelledby={`${id}-label ${id}-button`} aria-describedby={`${id}-help`} aria-invalid={Boolean(problem)} />
          <label htmlFor={id} id={`${id}-button`} className="second">{value ? 'Change picture' : 'Choose a picture'}</label>
          {value && <button type="button" onClick={() => { setProblem(''); onChange(null); }}>Remove picture</button>}
          <p className="help" id={`${id}-help`}>JPG, PNG or WebP, up to 10 MB.</p>
        </div>
      </div>
      {busy && <progress max={100} value={progress} aria-label="Getting the picture ready" />}
      <p role="alert" className="problem">{problem}</p>
      <p role="status" className="help">{busy ? 'Getting the picture ready...' : value ? `Your picture is ready. We get it with your ${sentWith}.` : ''}</p>
    </div>
  );
};
export default PhotoField;
