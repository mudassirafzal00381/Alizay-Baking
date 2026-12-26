import { signOut } from 'firebase/auth';
import { auth } from '../firebase/config';

// Shown to accounts that are signed in but are neither owner nor staff
const NoAccess = ({ user, profile, loadError }) => {
  let message = 'This account does not have access to the admin panel.';
  if (loadError) message = 'Your access could not be checked. Please check your connection and reload the page.';
  else if (profile?.isBlocked) message = 'This account has been blocked.';

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
      <div className="glass" style={{ padding: '2.5rem', maxWidth: '520px', borderRadius: '16px', textAlign: 'center' }}>
        <h1 style={{ fontSize: '1.5rem' }}>No access</h1>
        <p style={{ margin: '0.75rem 0', color: 'var(--color-text-muted)' }}>{message}</p>
        {!loadError && !profile?.isBlocked && (
          <p style={{ fontSize: '0.9rem' }}>
            The owner can give access on the Users page. For the first owner account, open Firestore, go to
            {' '}<code>users / {user.uid}</code> and set the field <code>role</code> to <code>owner</code>.
          </p>
        )}
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', marginTop: '1.5rem' }}>
          {loadError && <button className="btn btn-primary" onClick={() => window.location.reload()}>Reload</button>}
          <button className="btn btn-secondary" onClick={() => signOut(auth)}>Sign out</button>
        </div>
      </div>
    </div>
  );
};

export default NoAccess;
