import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';
import { toDate } from '../utils/format';

const NAMES = [['website', 'Website'], ['orders', 'Orders'], ['payments', 'Payments'], ['waiting', 'New orders'], ['refunds', 'Refunds'], ['app', 'Mobile app'], ['visits', 'Traffic'], ['backup', 'Backup']];
const TOO_OLD = 45 * 60000; // three rounds missed

// What the server found in its last round (functions/watch.js). For the owner.
const SystemCheck = () => {
  const [state, setState] = useState(undefined); // null: never ran
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const stop = onSnapshot(doc(db, 'watch', 'state'), (snap) => { setState(snap.exists() ? snap.data() : null); setNow(Date.now()); }, (error) => { console.error('Error loading the system check:', error); setFailed(true); });
    // Silence is also a sign: the page must notice it while it stays open
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => { stop(); clearInterval(timer); };
  }, []);
  if (state === undefined && !failed) return null;

  const last = toDate(state?.at);
  const isOld = Boolean(last) && now - last.getTime() > TOO_OLD;
  const lines = NAMES.filter(([key]) => state?.checks?.[key]).map(([key, name]) => ({ key, name, ...state.checks[key] }));
  const wrong = lines.filter(({ ok }) => ok === false);
  const line = ({ key, name, ok, text }) => <li key={key} style={{ padding: '4px 0' }}><span aria-hidden="true">{ok === false ? '🔴' : ok ? '🟢' : '⚪'}</span> <strong>{name}:</strong> {text}</li>;
  const list = { listStyle: 'none', margin: '0.75rem 0 0', padding: 0, fontSize: '0.9rem' };
  return (
    <section aria-label="System check" className="glass" style={{ padding: '1.25rem 1.5rem', borderRadius: '12px', marginBottom: '2rem' }}>
      <h3 style={{ margin: 0, fontSize: '1.1rem' }}>System Check</h3>
      {failed ? <p role="alert" style={{ color: '#b91c1c' }}>The system check could not be loaded.</p>
        : !last ? <p style={{ color: 'var(--color-text-muted)' }}>The automatic check has not run yet. It starts when the server functions are online.</p>
          : (
            <>
              <p style={{ margin: '4px 0 0', color: isOld ? '#b91c1c' : 'var(--color-text-muted)', fontSize: '0.9rem' }}>
                {isOld ? `The automatic check stands still since ${last.toLocaleString()}. Please tell your developer.` : `${wrong.length === 0 ? 'No problem found.' : `${wrong.length} to look at.`} Last check: ${last.toLocaleTimeString()}`}
              </p>
              <ul style={list}>{wrong.map(line)}</ul>
              <details><summary style={{ cursor: 'pointer', fontSize: '0.9rem', marginTop: '0.5rem' }}>Show everything</summary><ul style={list}>{lines.filter(({ ok }) => ok !== false).map(line)}</ul></details>
            </>
          )}
    </section>
  );
};

export default SystemCheck;
