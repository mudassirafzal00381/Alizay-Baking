import { useEffect, useState } from 'react';
import { signOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { DEFAULT_SIGN_OUT_AFTER, isIdle, markActive, usedSecondStep } from '../services/security';
import TwoStepSetup from './TwoStepSetup';

const CHECK_EVERY = 30000;
const SIGNS_OF_LIFE = ['pointerdown', 'keydown', 'wheel', 'touchstart'];

// Stands before every page: asks for the second step when the owner requires it, and signs out
// a panel that nobody uses. firestore.rules refuse the data without the second step anyway.
const SecurityGate = ({ user, children }) => {
  const [config, setConfig] = useState(null);
  const [secondStep, setSecondStep] = useState(null);

  useEffect(() => onSnapshot(doc(db, 'security', 'config'), (snapshot) => setConfig(snapshot.data() || {}), (error) => {
    console.warn('The security settings could not be read:', error.code);
    setConfig({});
  }), []);
  useEffect(() => {
    let current = true;
    usedSecondStep(user).catch(() => false).then((used) => { if (current) setSecondStep(used); });
    return () => { current = false; };
  }, [user]);

  const minutes = config ? config.signOutAfter || DEFAULT_SIGN_OUT_AFTER : null;
  useEffect(() => {
    if (!minutes) return undefined;
    const check = () => {
      if (!isIdle(minutes)) return false;
      signOut(auth).catch((error) => console.error('Automatic sign-out:', error));
      return true;
    };
    if (check()) return undefined;
    markActive();
    let marked = Date.now();
    const alive = () => {
      // A computer that was asleep wakes up with a click: that click must not count
      if (Date.now() - marked < 5000 || check()) return;
      marked = Date.now();
      markActive(marked);
    };
    SIGNS_OF_LIFE.forEach((name) => window.addEventListener(name, alive, { passive: true }));
    const timer = setInterval(check, CHECK_EVERY);
    return () => {
      SIGNS_OF_LIFE.forEach((name) => window.removeEventListener(name, alive));
      clearInterval(timer);
    };
  }, [minutes]);

  if (!config || secondStep === null) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-50 text-gray-500">Loading...</div>;
  }
  if (config.twoStep === true && !secondStep) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
        <div className="glass" style={{ padding: '2.5rem', maxWidth: '520px', borderRadius: '16px' }}>
          <h1 style={{ fontSize: '1.5rem', marginBottom: '0.75rem' }}>Two-step login needed</h1>
          <p style={{ marginBottom: '1rem', color: 'var(--color-text-muted)' }}>The owner has switched on two-step login for the whole team.</p>
          <TwoStepSetup user={user} />
          <button type="button" className="btn btn-secondary" style={{ marginTop: '1.5rem' }} onClick={() => signOut(auth)}>Sign out</button>
        </div>
      </div>
    );
  }
  return children;
};

export default SecurityGate;
