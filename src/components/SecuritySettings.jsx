import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, doc, getDoc, getDocs, limit, orderBy, query, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAccess } from '../context/access';
import { DEFAULT_SIGN_OUT_AFTER, usedSecondStep } from '../services/security';
import { toDate } from '../utils/format';
import TwoStepSetup from './TwoStepSetup';

const TIMES = [[30, '30 minutes'], [120, '2 hours'], [480, '8 hours'], [720, '12 hours'], [1440, '24 hours']];

const SecuritySettings = () => {
  const { user } = useAccess();
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const { data, isError } = useQuery({
    queryKey: ['security'],
    queryFn: async () => {
      const [config, events, secondStep] = await Promise.all([
        getDoc(doc(db, 'security', 'config')),
        getDocs(query(collection(db, 'securityEvents'), orderBy('at', 'desc'), limit(20))),
        usedSecondStep(user),
      ]);
      return {
        config: { twoStep: false, signOutAfter: DEFAULT_SIGN_OUT_AFTER, ...config.data() },
        events: events.docs.map(item => ({ id: item.id, ...item.data() })),
        secondStep,
      };
    },
  });

  const save = async (change) => {
    if (isSaving) return;
    const config = { ...data.config, ...change };
    if (change.twoStep && !window.confirm('Everybody of the team needs an authenticator app from now on, also you. Continue?')) return;
    if (change.twoStep === false && !window.confirm('Without two-step login a stolen password is enough to open the admin panel. Switch it off?')) return;
    setIsSaving(true);
    try {
      await setDoc(doc(db, 'security', 'config'), config);
      queryClient.setQueryData(['security'], { ...data, config });
    } catch (error) {
      console.error(error);
      alert('Failed to save the security settings.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section aria-label="Security" style={{ marginBottom: '2rem', marginTop: '2rem', borderTop: '1px solid var(--glass-border)', paddingTop: '2rem' }}>
      <h3 style={{ marginBottom: '1rem' }}>Security</h3>
      {isError && <p style={{ color: '#ef4444' }}>The security settings could not be loaded.</p>}
      {data && <>
        <div style={{ marginBottom: '1.25rem' }}><TwoStepSetup user={user} /></div>
        <label style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', marginBottom: '0.5rem' }}>
          <input type="checkbox" checked={data.config.twoStep} disabled={isSaving || (!data.secondStep && !data.config.twoStep)} onChange={(e) => save({ twoStep: e.target.checked })} />
          Require two-step login for Owner and Staff
        </label>
        {!data.secondStep && <p style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>Possible after you have signed in with two steps yourself.</p>}
        <label style={{ display: 'block', margin: '1rem 0 1.5rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>Sign Out When Nobody Uses the Panel For
          <select className="glass" value={data.config.signOutAfter} disabled={isSaving} onChange={(e) => save({ signOutAfter: Number(e.target.value) })} style={{ display: 'block', marginTop: '0.5rem', padding: '0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', font: 'inherit' }}>
            {TIMES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <h4 style={{ marginBottom: '0.5rem' }}>Access and Logins</h4>
        {data.events.length === 0 && <p style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>New roles and logins on a new device are shown here.</p>}
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.5rem', fontSize: '0.9rem' }}>
          {data.events.map(item => <li key={item.id} style={{ overflowWrap: 'anywhere' }}>{item.text} <span style={{ color: 'var(--color-text-muted)' }}>· {toDate(item.at)?.toLocaleString()}</span></li>)}
        </ul>
      </>}
    </section>
  );
};

export default SecuritySettings;
