import { useState } from 'react';
import { secondStepOf, securityProblem, sendConfirmation, startSecondStep } from '../services/security';

const inputStyle = { width: '100%', padding: '0.75rem', border: '1px solid #cbd5e1', borderRadius: '8px', outline: 'none', font: 'inherit' };

// Connects the account with an authenticator app. Used in Settings, and as the first page
// for everybody of the team once the owner requires two steps.
const TwoStepSetup = ({ user }) => {
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (work) => {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await work();
    } catch (error) {
      console.warn('Two-step login:', error.code || error.message);
      setMessage(securityProblem(error));
    } finally {
      setBusy(false);
    }
  };

  if (secondStepOf(user)) return <p>Your account uses two-step login. ✅</p>;
  if (!user.emailVerified) {
    return (
      <div>
        <p style={{ marginBottom: '0.75rem' }}>First confirm that <strong>{user.email}</strong> is yours. Open the link in the email, then reload this page.</p>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => run(async () => { await sendConfirmation(user); setMessage('The email has been sent. Look in the spam folder too.'); })}>Send Confirmation Email</button>
        {message && <p role="status" style={{ marginTop: '0.75rem' }}>{message}</p>}
      </div>
    );
  }
  return (
    <div>
      {!setup ? (
        <>
          <p style={{ marginBottom: '0.75rem' }}>Install Google Authenticator or Microsoft Authenticator on your phone. After that you need your password and a code from the phone to sign in.</p>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => run(async () => setSetup(await startSecondStep(user)))}>Set Up Two-Step Login</button>
        </>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); run(() => setup.finish(code)); }}>
          <p>1. In the authenticator app choose <strong>Enter a setup key</strong>, and type this key (time based):</p>
          <p style={{ fontFamily: 'monospace', fontSize: '1.05rem', overflowWrap: 'anywhere', margin: '0.5rem 0' }}>{setup.key.match(/.{1,4}/g).join(' ')}</p>
          <p style={{ marginBottom: '0.75rem' }}>On this phone? <a href={setup.link}>Open the authenticator app</a>. Never send this key to anybody.</p>
          <label style={{ display: 'block', marginBottom: '0.75rem' }}>2. The 6 digits that the app shows now
            <input style={{ ...inputStyle, marginTop: '0.4rem' }} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy || code.length !== 6}>Confirm and Sign In Again</button>
        </form>
      )}
      {message && <p role="alert" style={{ marginTop: '0.75rem', color: '#b91c1c' }}>{message}</p>}
    </div>
  );
};

export default TwoStepSetup;
