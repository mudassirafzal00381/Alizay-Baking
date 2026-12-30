import { useState } from 'react';
import { addDoc, collection } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAccess } from '../context/access';
import { OCCASIONS } from '../../customer-app/src/utils/occasions.js';
import { REVIEW_SOURCES } from '../../customer-app/src/utils/ourWork.js';
import { compressImage } from '../utils/image';
import { prepareReview } from '../utils/ourWork';
import { useSaveMutation } from '../utils/useSaveMutation';
import PhotoField from './PhotoField';
import '../pages/Products.css';

const EMPTY = { userName: '', comment: '', occasion: '', source: '', sourceLink: '', rating: '', customerAgreed: false };

// A real review that a customer wrote on Google, WhatsApp and so on
const AddReview = ({ onClose, onSaved }) => {
  const { user } = useAccess();
  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const mutation = useSaveMutation({
    mutationFn: async (data) => {
      const image = file ? await compressImage(file) : '';
      await addDoc(collection(db, 'reviews'), { ...data, image, hasPhoto: Boolean(image), createdAt: new Date() });
    },
    onSuccess: onSaved,
    onError: (error) => { console.error('Error adding review:', error); alert(error.code ? 'Failed to save the review. Please try again.' : error.message); },
  });
  const submit = (e) => {
    e.preventDefault();
    const { problem, data } = prepareReview(form, user.uid);
    if (problem) alert(problem); else mutation.mutate(data);
  };
  return (
    <div className="modal-overlay">
      <div className="modal-content" role="dialog" aria-label="Add a review">
        <h2>Add a Review</h2>
        <p style={{ marginBottom: '1rem', color: 'var(--color-text-muted)' }}>Only words that a real customer has written or told you, without changes. It appears on the website after you approve it, and does not count for the stars.</p>
        <form onSubmit={submit}>
          <div className="form-group"><label>Customer Name<input type="text" maxLength={100} value={form.userName} onChange={set('userName')} /></label></div>
          <div className="form-group"><label>What the Customer Wrote<textarea rows={4} maxLength={3000} value={form.comment} onChange={set('comment')} /></label></div>
          <div className="form-group"><label>Where<select value={form.source} onChange={set('source')}><option value="">Please choose</option>{REVIEW_SOURCES.map((name) => <option key={name}>{name}</option>)}</select></label></div>
          <div className="form-group"><label>Link to the Review (Optional)<input type="text" maxLength={500} value={form.sourceLink} placeholder="https://" onChange={set('sourceLink')} /></label></div>
          <div className="form-group"><label>Occasion (Optional)<select value={form.occasion} onChange={set('occasion')}><option value="">Not known</option>{OCCASIONS.map(([name]) => <option key={name}>{name}</option>)}</select></label></div>
          <div className="form-group"><label>Stars the Customer Gave (Optional)<select value={form.rating} onChange={set('rating')}><option value="">None given</option>{[5, 4, 3, 2, 1].map((stars) => <option key={stars}>{stars}</option>)}</select></label></div>
          <PhotoField label="Photo from the Customer (Optional)" file={file} onPick={setFile} onRemove={() => setFile(null)} />
          <div className="form-group"><label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 400 }}><input type="checkbox" style={{ width: 'auto' }} checked={form.customerAgreed} onChange={(e) => setForm({ ...form, customerAgreed: e.target.checked })} />This is a real customer, who allows us to show the name, words and photo</label></div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={mutation.isPending}>{mutation.isPending ? 'Saving...' : 'Save Review'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};
export default AddReview;
