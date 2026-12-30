'use client';
import Link from 'next/link';
import { useState } from 'react';
import { normalizePhone, PHONE_ERROR } from '../../../customer-app/src/utils/validation.js';
import { deleteAccount } from '../lib/client/account';
import { useSession } from '../lib/client/session';
import { usePhoneCheck } from '../lib/client/usePhoneCheck';
import CodeField from './CodeField';
import Field from './Field';
import Waiting from './Waiting';

// Asks for the password, or for a code by SMS from a guest, and deletes the account
const DeleteAccountForm = () => {
  const session = useSession();
  const check = usePhoneCheck('robot-check');
  const [values, setValues] = useState({ password: '', phone: '', sure: false });
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  if (result) {
    return (
      <div role="status">
        <h2>Your account is deleted</h2>
        <p>{result.openOrders > 0 ? 'Your open order will still be delivered. After that, your details are removed from it too.' : 'Your details have been removed.'}</p>
        <Link className="main" href="/">Back to the menu</Link>
      </div>
    );
  }
  if (session.status === 'loading') return <Waiting>Opening your account...</Waiting>;

  const withPassword = session.status === 'in' && Boolean(session.user.email);
  const phone = normalizePhone(session.guestPhone || values.phone);
  const change = (name) => (event) => {
    setValues((old) => ({ ...old, [name]: name === 'sure' ? event.target.checked : event.target.value }));
    setProblem('');
    if (name === 'phone') check.forget();
  };
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    if (withPassword && !values.password) { setProblem('Please enter your password.'); return; }
    if (!withPassword && !phone) { setProblem(PHONE_ERROR); return; }
    if (!values.sure) { setProblem('Please tick the box: deleting cannot be undone.'); return; }
    setBusy(true);
    setProblem('');
    try {
      if (!withPassword && check.sentTo !== phone) { await check.send(phone); return; }
      if (!withPassword) await check.confirm(); // signs in again with this number
      setResult(await deleteAccount(withPassword ? values.password : null));
    } catch (error) { setProblem(error.message); } finally { setBusy(false); }
  };

  const waitingForCode = !withPassword && check.sentTo && check.sentTo === phone;
  return (
    <form className="form" noValidate onSubmit={submit}>
      <h2>Delete it now</h2>
      {withPassword
        ? <><p>You are logged in as {session.user.email}.</p><Field label="Password" type="password" autoComplete="current-password" value={values.password} onChange={change('password')} /></>
        : (
          <>
            {session.status === 'out' && <p>With an email and a password: <Link href="/account?next=/delete-account">log in first</Link>. Ordered as a guest? Use your mobile number.</p>}
            {session.guestPhone ? <p>You are here as a guest with the number {session.guestPhone}.</p> : <Field label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="0300-1234567" value={values.phone} onChange={change('phone')} />}
          </>
        )}
      <label className="check"><input type="checkbox" checked={values.sure} onChange={change('sure')} /> I know that this cannot be undone.</label>
      {waitingForCode && <CodeField check={check} onAgain={() => { setProblem(''); check.send(phone).catch((error) => setProblem(error.message)); }} />}
      <p className="problem" role="alert">{problem}</p>
      <button className="main" type="submit" disabled={busy}>{busy ? 'One moment...' : withPassword || waitingForCode ? 'Delete my account' : 'Send me a code by SMS'}</button>
      <div id="robot-check" />
    </form>
  );
};
export default DeleteAccountForm;
