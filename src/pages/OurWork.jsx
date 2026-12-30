import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { addDoc, collection, deleteDoc, doc, getDocs, updateDoc } from 'firebase/firestore';
import { Edit, Loader2, Plus, Trash2 } from 'lucide-react';
import { db } from '../firebase/config';
import AboutForm from '../components/AboutForm';
import PhotoField from '../components/PhotoField';
import { OCCASIONS } from '../../customer-app/src/utils/occasions.js';
import { compressImage } from '../utils/image';
import { prepareWork } from '../utils/ourWork';
import { useSaveMutation } from '../utils/useSaveMutation';
import './Products.css';

const EMPTY = { title: '', occasion: '', pounds: '', serves: '', price: '', tiers: '', flavour: '', atEvent: false, ownWork: false, shown: false, image: '' };
const FACTS = [['pounds', 'Weight (lb)', 'any'], ['serves', 'Enough for (people)', '1'], ['price', 'What the Customer Paid (PKR)', '1'], ['tiers', 'Tiers', '1']];
const TICKS = [['ownWork', 'We made this cake ourselves, and the photo is ours'], ['atEvent', 'The photo is from a real event, and the family agrees'], ['shown', 'Show it on the website']];
const checkRow = { display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 400 };

const fetchWorks = async () => {
  const time = (value) => value?.toMillis?.() ?? new Date(value || 0).getTime();
  return (await getDocs(collection(db, 'portfolio'))).docs.map((item) => ({ ...item.data(), id: item.id })).sort((a, b) => time(b.createdAt) - time(a.createdAt));
};

const OurWork = () => {
  const queryClient = useQueryClient();
  const { data: works = [], isLoading, isError } = useQuery({ queryKey: ['portfolio'], queryFn: fetchWorks });
  const [form, setForm] = useState(null); // the open window
  const [file, setFile] = useState(null);
  const close = () => { setForm(null); setFile(null); };
  const open = (item) => { setFile(null); setForm({ ...item, ...Object.fromEntries(FACTS.map(([key]) => [key, item[key] || ''])) }); };
  const done = () => queryClient.invalidateQueries({ queryKey: ['portfolio'] });
  const failed = (error) => { console.error('Error saving the cake:', error); alert(error.code ? 'Failed to save. Please try again.' : error.message); };

  const saveMutation = useSaveMutation({
    mutationFn: async ({ id, data, image, picked }) => {
      const all = { ...data, image: picked ? await compressImage(picked) : image };
      if (id) await updateDoc(doc(db, 'portfolio', id), all);
      else await addDoc(collection(db, 'portfolio'), { ...all, createdAt: new Date() });
    },
    onSuccess: () => { close(); done(); },
    onError: failed,
  });
  const deleteMutation = useSaveMutation({ mutationFn: (id) => deleteDoc(doc(db, 'portfolio', id)), onSuccess: done, onError: failed });

  const submit = (e) => {
    e.preventDefault();
    const { problem, data } = prepareWork(form, Boolean(file || form.image));
    if (problem) { alert(problem); return; }
    saveMutation.mutate({ id: form.id, data, image: form.image || '', picked: file });
  };
  const shown = works.filter((item) => item.shown).length;

  return (
    <div className="animate-fade-in">
      <div className="page-header" style={{ marginBottom: '2rem', display: 'flex', flexWrap: 'wrap', gap: '1rem', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem' }}>Our Work</h1>
          <p style={{ color: 'var(--color-text-muted)' }}>Cakes you have made. {works.length} saved, {shown} on the website. 20 to 30 are a good number.</p>
        </div>
        <button className="btn btn-primary" onClick={() => open(EMPTY)} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Plus size={18} /> Add a Cake</button>
      </div>

      {isLoading ? <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}><Loader2 className="animate-spin" size={40} color="var(--color-primary)" /></div>
        : isError ? <div className="glass" style={{ padding: '2rem', textAlign: 'center', color: '#ef4444' }}>Failed to load the cakes from database.</div>
          : works.length === 0 ? <div className="glass" style={{ padding: '2rem', marginBottom: '2rem' }}>No cakes yet. The website shows the part "Cakes we have made" as soon as the first one is switched on.</div>
            : (
              <ul style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '1rem', listStyle: 'none', padding: 0, margin: '0 0 2rem' }}>
                {works.map((item) => (
                  <li key={item.id} className="glass" style={{ padding: '1rem', display: 'grid', gap: '6px', alignContent: 'start' }}>
                    {item.image ? <img src={item.image} alt={item.title} style={{ width: '100%', aspectRatio: 1, objectFit: 'cover', borderRadius: '8px' }} /> : <span style={{ color: '#b45309' }}>No photo yet</span>}
                    <b>{item.title}</b>
                    <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>{[item.occasion, item.pounds > 0 && `${item.pounds} lb`, item.serves > 0 && `${item.serves} people`, item.price > 0 && `PKR ${item.price.toLocaleString()}`].filter(Boolean).join(', ') || 'No details'}</span>
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: item.shown ? '#15803d' : '#b45309' }}>{item.shown ? 'On the website' : 'Hidden'}</span>
                    <span style={{ display: 'flex', gap: '0.5rem' }}>
                      <button className="btn btn-secondary" aria-label={`Edit ${item.title}`} onClick={() => open(item)}><Edit size={16} /></button>
                      <button className="btn btn-secondary" aria-label={`Delete ${item.title}`} disabled={deleteMutation.isPending} onClick={() => { if (window.confirm(`Delete "${item.title}"? This cannot be undone.`)) deleteMutation.mutate(item.id); }}><Trash2 size={16} /></button>
                    </span>
                  </li>
                ))}
              </ul>
            )}

      <AboutForm />

      {form && (
        <div className="modal-overlay">
          <div className="modal-content" role="dialog" aria-label={form.id ? 'Edit cake' : 'Add a cake'}>
            <h2>{form.id ? 'Edit Cake' : 'Add a Cake'}</h2>
            <form onSubmit={submit}>
              <PhotoField label="Photo" photo={form.image} file={file} onPick={setFile} />
              <div className="form-group"><label>Name<input type="text" maxLength={100} value={form.title} placeholder="e.g. Rose gold cake with butterflies" onChange={(e) => setForm({ ...form, title: e.target.value })} /></label></div>
              <div className="form-group"><label>Occasion<select value={form.occasion} onChange={(e) => setForm({ ...form, occasion: e.target.value })}><option value="">Not known</option>{OCCASIONS.map(([name]) => <option key={name}>{name}</option>)}</select></label></div>
              {FACTS.map(([key, label, step]) => <div className="form-group" key={key}><label>{label}<input type="number" min="0" step={step} value={form[key]} placeholder="Empty: not shown" onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></label></div>)}
              <div className="form-group"><label>Flavour<input type="text" maxLength={100} value={form.flavour || ''} placeholder="e.g. Chocolate" onChange={(e) => setForm({ ...form, flavour: e.target.value })} /></label></div>
              {TICKS.map(([key, label]) => <div className="form-group" key={key}><label style={checkRow}><input type="checkbox" style={{ width: 'auto' }} checked={form[key] === true} onChange={(e) => setForm({ ...form, [key]: e.target.checked })} />{label}</label></div>)}
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={close}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saveMutation.isPending}>{saveMutation.isPending ? 'Saving...' : 'Save Cake'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default OurWork;
