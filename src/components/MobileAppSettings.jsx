import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { Loader2, Save, Trash2 } from 'lucide-react';

// What the customer app does: a break with a message, and the oldest version that may be used.
// The app reads settings/app (customer-app/src/components/AppGate.js). The website keeps working.
const loadApp = async () => {
  const [settings, problems] = await Promise.all([getDoc(doc(db, 'settings', 'app')), getDocs(collection(db, 'appProblems'))]);
  return {
    settings: settings.data() || {},
    problems: problems.docs.map(item => ({ id: item.id, ...item.data() })).sort((a, b) => (b.lastSeen?.toMillis?.() || 0) - (a.lastSeen?.toMillis?.() || 0)),
  };
};
const isVersion = (value) => /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(value);
const inputStyle = { width: '100%', padding: '0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', outline: 'none', font: 'inherit' };
const labelStyle = { display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' };
const VERSIONS = [
  { key: 'minVersionAndroid', label: 'Oldest Android Version', store: 'Google Play', link: 'playStoreLink', saveAs: 'androidLink' },
  { key: 'minVersionIos', label: 'Oldest iPhone Version', store: 'App Store', link: 'appStoreLink', saveAs: 'iosLink' },
];

const MobileAppSettings = ({ shop }) => {
  const queryClient = useQueryClient();
  const { data, isError } = useQuery({ queryKey: ['appSettings'], queryFn: loadApp });
  const [edited, setEdited] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const form = { maintenance: false, maintenanceMessage: '', minVersionAndroid: '', minVersionIos: '', ...data?.settings, ...edited };

  const save = async () => {
    if (isSaving) return;
    const values = { maintenance: form.maintenance === true, maintenanceMessage: form.maintenanceMessage.trim().slice(0, 300) };
    for (const { key, label, store, link, saveAs } of VERSIONS) {
      values[key] = form[key].trim();
      values[saveAs] = String(shop[link] || '').trim();
      if (values[key] && !isVersion(values[key])) { alert(`${label}: please write it like 1.0.0`); return; }
      if (values[key] && !values[saveAs]) { alert(`${label}: please save the ${store} link first. Without it customers could not update.`); return; }
      if (values[key] && values[key] !== (data.settings[key] || '') && !window.confirm(`Everybody with an app older than ${values[key]} must update before they can order. Can version ${values[key]} already be downloaded from the ${store}?`)) return;
    }
    if (values.maintenance && data.settings.maintenance !== true && !window.confirm('Nobody can use the app until you switch this off again. Continue?')) return;
    setIsSaving(true);
    try {
      await setDoc(doc(db, 'settings', 'app'), values, { merge: true });
      queryClient.setQueryData(['appSettings'], { ...data, settings: { ...data.settings, ...values } });
      setEdited({});
      alert('App settings saved.');
    } catch (err) {
      console.error(err);
      alert('Failed to save the app settings.');
    } finally {
      setIsSaving(false);
    }
  };
  const removeProblem = async (id) => {
    try {
      await deleteDoc(doc(db, 'appProblems', id));
      queryClient.setQueryData(['appSettings'], old => ({ ...old, problems: old.problems.filter(item => item.id !== id) }));
    } catch (err) {
      console.error(err);
      alert('Failed to remove this line.');
    }
  };

  return (
    <section aria-label="Mobile app" style={{ marginBottom: '2rem', marginTop: '2rem', borderTop: '1px solid var(--glass-border)', paddingTop: '2rem' }}>
      <h3 style={{ marginBottom: '0.5rem' }}>Mobile App</h3>
      {isError && <p style={{ color: '#ef4444' }}>The app settings could not be loaded.</p>}
      {data && <>
        <p style={{ marginBottom: '1rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>Works at once on every phone with the app. The website is not changed by this.</p>
        <label style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', marginBottom: '1rem', cursor: 'pointer' }}>
          <input type="checkbox" checked={form.maintenance === true} onChange={(e) => setEdited({ ...edited, maintenance: e.target.checked })} />
          Close the app for a while (maintenance)
        </label>
        <label style={labelStyle} htmlFor="maintenance-message">Message While Closed</label>
        <textarea id="maintenance-message" className="glass" rows={2} maxLength={300} style={{ ...inputStyle, marginBottom: '1rem' }} value={form.maintenanceMessage} onChange={(e) => setEdited({ ...edited, maintenanceMessage: e.target.value })} placeholder="e.g. We are back at 5 PM. Please order on WhatsApp until then." />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
          {VERSIONS.map(({ key, label }) => (
            <div key={key}>
              <label style={labelStyle} htmlFor={key}>{label}</label>
              <input id={key} type="text" className="glass" style={inputStyle} value={form[key]} onChange={(e) => setEdited({ ...edited, [key]: e.target.value })} placeholder="Empty: every version may be used" />
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-primary" onClick={save} disabled={isSaving}>
          {isSaving ? <Loader2 className="animate-spin" size={18} /> : <><Save size={18} /> Save App Settings</>}
        </button>

        <h4 style={{ margin: '2rem 0 0.5rem' }}>Problems in the App</h4>
        <p style={{ marginBottom: '1rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>{data.problems.length === 0 ? 'No problem has been reported.' : 'Reported by phones, without any details of the customer. Show this list to your developer.'}</p>
        {data.problems.slice(0, 30).map(item => (
          <div key={item.id} style={{ display: 'flex', gap: '1rem', alignItems: 'center', padding: '0.75rem 1rem', marginBottom: '0.5rem', border: '1px solid var(--glass-border)', borderRadius: '8px' }}>
            <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
              <div style={{ fontWeight: 600 }}>{item.message}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>{[`${item.count || 1} times`, item.platform, item.version && `version ${item.version}`, item.fatal && 'app closed', item.lastSeen?.toDate?.().toLocaleString(), item.place].filter(Boolean).join(' · ')}</div>
            </div>
            <button type="button" aria-label="Remove problem" title="Remove" onClick={() => removeProblem(item.id)} style={{ background: 'none', border: 'none', color: '#FF3B30', cursor: 'pointer' }}><Trash2 size={18} /></button>
          </div>
        ))}
      </>}
    </section>
  );
};

export default MobileAppSettings;
