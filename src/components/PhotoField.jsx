import { isImageFile } from '../utils/image';

// One photo in a form. `photo` is what is saved now, `file` the newly picked one.
const PhotoField = ({ label, photo, file, onPick, onRemove }) => (
  <div className="form-group">
    <label>{label}
      <input type="file" accept="image/*" onChange={(e) => {
        const picked = e.target.files[0];
        if (!picked) return;
        if (isImageFile(picked)) onPick(picked); else { alert('Please select a valid image file.'); e.target.value = ''; }
      }} />
    </label>
    {file ? <span style={{ fontSize: '0.85rem' }}>New photo: {file.name}</span> : photo && <img src={photo} alt={`${label} now`} style={{ width: '120px', height: '120px', objectFit: 'cover', borderRadius: '8px' }} />}
    {(file || photo) && onRemove && <button type="button" className="btn btn-secondary" style={{ display: 'block', marginTop: '6px', padding: '4px 10px', fontSize: '0.8rem' }} onClick={onRemove}>Remove photo</button>}
  </div>
);
export default PhotoField;
