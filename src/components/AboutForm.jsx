import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { ABOUT_FIELDS } from '../../customer-app/src/utils/ourWork.js';
import { compressImage } from '../utils/image';
import { prepareAbout } from '../utils/ourWork';
import { useSaveMutation } from '../utils/useSaveMutation';
import PhotoField from './PhotoField';

const read = async (id) => { const found = await getDoc(doc(db, 'settings', id)); return found.exists() ? found.data() : {}; };
const fetchAbout = async () => { const [about, front] = await Promise.all([read('about'), read('shopfront')]); return { about, front }; };

// The page "About us" of the website. An empty field is simply not shown there.
const AboutForm = () => {
  const queryClient = useQueryClient();
  const { data: saved, isError } = useQuery({ queryKey: ['about'], queryFn: fetchAbout });
  const [edited, setEdited] = useState(null);
  const mutation = useSaveMutation({
    mutationFn: async ({ about, bakerFile, frontFile, frontPhoto, bakerPhoto }) => {
      const image = bakerFile ? await compressImage(bakerFile) : bakerPhoto;
      const front = frontFile ? await compressImage(frontFile) : frontPhoto;
      await setDoc(doc(db, 'settings', 'about'), { ...prepareAbout(about), image, hasPhoto: Boolean(image) });
      await setDoc(doc(db, 'settings', 'shopfront'), { image: front, hasPhoto: Boolean(front), alt: 'Our bakery' });
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['about'] }); setEdited(null); alert('Saved. The website shows it within a minute.'); },
    onError: (error) => { console.error('Error saving About:', error); alert(error.code ? 'Failed to save. Please try again.' : error.message); },
  });
  // no form after an error: saving empty fields would erase the real texts
  if (isError) return <p style={{ color: '#ef4444' }}>Failed to load the texts from database.</p>;
  if (!saved) return <p>Loading the texts...</p>;
  const form = edited || { about: saved.about, bakerPhoto: saved.about.image || '', frontPhoto: saved.front.image || '', bakerFile: null, frontFile: null };
  const set = (change) => setEdited({ ...form, ...change });
  const setText = (key, value) => set({ about: { ...form.about, [key]: value } });
  return (
    <form className="glass" style={{ padding: '2rem', maxWidth: '800px' }} onSubmit={(e) => { e.preventDefault(); mutation.mutate(form); }}>
      <h2 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>About the Bakery</h2>
      <p style={{ color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}>Shown on the page "About us" of the website. Please write only what is true. Empty fields are not shown.</p>
      <div className="form-group"><label>Name of the Baker<input type="text" maxLength={80} value={form.about.name || ''} onChange={(e) => setText('name', e.target.value)} /></label></div>
      <PhotoField label="Photo of the Baker" photo={form.bakerPhoto} file={form.bakerFile} onPick={(bakerFile) => set({ bakerFile })} onRemove={() => set({ bakerFile: null, bakerPhoto: '' })} />
      <PhotoField label="Photo of the Shop or Kitchen" photo={form.frontPhoto} file={form.frontFile} onPick={(frontFile) => set({ frontFile })} onRemove={() => set({ frontFile: null, frontPhoto: '' })} />
      {ABOUT_FIELDS.map(([key, title, question, most]) => <div className="form-group" key={key}><label>{title}<textarea rows={3} maxLength={most} placeholder={question} value={form.about[key] || ''} onChange={(e) => setText(key, e.target.value)} /></label></div>)}
      <button type="submit" className="btn btn-primary" disabled={mutation.isPending || !edited}>{mutation.isPending ? 'Saving...' : 'Save Texts'}</button>
    </form>
  );
};
export default AboutForm;
