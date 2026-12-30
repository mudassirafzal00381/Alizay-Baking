'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { readMapLink } from '../../../customer-app/src/utils/delivery.js';
import { normalizePhone, PHONE_ERROR } from '../../../customer-app/src/utils/validation.js';
import { addAddress, isValidEmail, logIn, logOut, removeAddress, resetPassword, saveOffers, saveProfile, signUp, watchAddresses } from '../lib/client/account';
import { useSession } from '../lib/client/session';
import Field from './Field';
import PlaceFields, { MAP_PROBLEM } from './PlaceFields';
import Waiting from './Waiting';

// A small form: checks the fields, shows what is wrong and what has worked
const useForm = (start) => {
  const [values, setValues] = useState(start);
  const [problems, setProblems] = useState({});
  const [problem, setProblem] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  return {
    values, problem, done, busy,
    set: (name) => (value) => { setValues((old) => ({ ...old, [name]: value })); setDone(''); },
    problems,
    field: (name) => ({ value: values[name], problem: problems[name], onChange: (event) => { setValues((old) => ({ ...old, [name]: event.target.value })); setDone(''); } }),
    submit: (check, work) => async (event) => {
      event.preventDefault();
      if (busy) return;
      const found = Object.fromEntries(Object.entries(check(values)).filter(([, text]) => text));
      setProblems(found);
      setProblem('');
      setDone('');
      if (Object.keys(found).length > 0) return;
      setBusy(true);
      try { setDone(await work(values) || ''); } catch (error) { setProblem(error.message); } finally { setBusy(false); }
    },
  };
};
const Result = ({ form }) => <><p className="problem" role="alert">{form.problem}</p><p className="done" role="status">{form.done}</p></>;

const Login = ({ onStart, onReady }) => {
  const form = useForm({ email: '', password: '' });
  return (
    <form className="form" noValidate onSubmit={form.submit(({ email, password }) => ({ email: isValidEmail(email) ? '' : 'Please enter your email.', password: password ? '' : 'Please enter your password.' }), async ({ email, password }) => { onStart(); await logIn(email, password); onReady(); })}>
      <Field label="Email" type="email" autoComplete="email" {...form.field('email')} />
      <Field label="Password" type="password" autoComplete="current-password" {...form.field('password')} />
      <Result form={form} />
      <button className="main" type="submit" disabled={form.busy}>{form.busy ? 'One moment...' : 'Log in'}</button>
    </form>
  );
};
const NewAccount = ({ onStart, onReady }) => {
  const form = useForm({ name: '', phone: '', email: '', password: '' });
  return (
    <form className="form" noValidate onSubmit={form.submit(({ name, phone, email, password }) => ({
      name: name.trim() ? '' : 'Please enter your name.', phone: normalizePhone(phone) ? '' : PHONE_ERROR,
      email: isValidEmail(email) ? '' : 'Please enter a valid email address.', password: password.length >= 6 ? '' : 'At least 6 letters or numbers.',
    }), async (values) => { onStart(); await signUp({ ...values, phone: normalizePhone(values.phone) }); onReady(); })}>
      <Field label="Name" autoComplete="name" maxLength={100} {...form.field('name')} />
      <Field label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="0300-1234567" {...form.field('phone')} />
      <Field label="Email" type="email" autoComplete="email" {...form.field('email')} />
      <Field label="Password (at least 6)" type="password" autoComplete="new-password" {...form.field('password')} />
      <p className="help">How we use your details: <Link href="/privacy">privacy</Link>.</p>
      <Result form={form} />
      <button className="main" type="submit" disabled={form.busy}>{form.busy ? 'One moment...' : 'Create account'}</button>
    </form>
  );
};
const Forgotten = () => {
  const form = useForm({ email: '' });
  return (
    <form className="form" noValidate onSubmit={form.submit(({ email }) => ({ email: isValidEmail(email) ? '' : 'Please enter your email.' }), async ({ email }) => { await resetPassword(email); return 'If this email has an account, a link is on its way. Please check your inbox and spam.'; })}>
      <Field label="Email" type="email" autoComplete="email" {...form.field('email')} />
      <Result form={form} />
      <button className="main" type="submit" disabled={form.busy}>Send me a link</button>
    </form>
  );
};

const Profile = ({ user, profile }) => {
  const form = useForm({ name: profile.name || '', phone: profile.phone || '' });
  return (
    <form className="form" noValidate onSubmit={form.submit(({ name, phone }) => ({ name: name.trim() ? '' : 'Please enter your name.', phone: normalizePhone(phone) ? '' : PHONE_ERROR }), async ({ name, phone }) => {
      try { await saveProfile(user.uid, { name, phone: normalizePhone(phone) }); } catch { throw new Error('This could not be saved. Please try again.'); }
      return 'Saved.';
    })}>
      <Field label="Name" autoComplete="name" maxLength={100} {...form.field('name')} />
      <Field label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} {...form.field('phone')} />
      <Result form={form} />
      <button className="main" type="submit" disabled={form.busy}>Save</button>
    </form>
  );
};

const Offers = ({ user, profile }) => {
  const [problem, setProblem] = useState('');
  const change = async (event) => {
    setProblem('');
    try { await saveOffers(user.uid, event.target.checked); } catch { setProblem('This could not be saved. Please try again.'); }
  };
  return (
    <div className="form">
      <label className="check"><input type="checkbox" checked={profile.whatsappOffers === true} onChange={change} />Send me offers on WhatsApp</label>
      <p className="help">Only if you want them. You can switch them off here at any time, or tell us to stop.</p>
      <p className="problem" role="alert">{problem}</p>
    </div>
  );
};

const Addresses = ({ uid, profile }) => {
  const [list, setList] = useState(null);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState('');
  useEffect(() => watchAddresses(uid, setList, () => setProblem('The addresses could not be loaded.')), [uid]);
  const form = useForm({ fullName: profile.name || '', phone: profile.phone || '', address: '', city: '', landmark: '', mapLink: '' });
  return (
    <>
      {list?.length === 0 && !adding && <p>No saved address yet.</p>}
      <ul className="lines">{(list || []).map((item) => (
        <li key={item.id}><div><b>{item.fullName}</b><p>{[item.address, item.landmark, item.area, item.city].filter(Boolean).join(', ')}</p><p className="help">{item.phone}</p></div>
          <div className="end"><button type="button" aria-label={`Remove ${item.address}`} onClick={() => removeAddress(uid, item.id).catch(() => setProblem('This could not be removed. Please try again.'))}>Remove</button></div></li>
      ))}</ul>
      <p className="problem" role="alert">{problem}</p>
      {adding ? (
        <form className="form" noValidate onSubmit={form.submit(({ fullName, phone, address, city, mapLink }) => ({
          mapLink: !mapLink.trim() || readMapLink(mapLink) ? '' : MAP_PROBLEM,
          fullName: fullName.trim() ? '' : 'Please enter a name.', phone: normalizePhone(phone) ? '' : PHONE_ERROR, address: address.trim() ? '' : 'Please enter the address.', city: city.trim() ? '' : 'Please enter the city.',
        }), async (values) => {
          try { await addAddress(uid, { fullName: values.fullName.trim(), phone: normalizePhone(values.phone), address: values.address.trim(), city: values.city.trim(), landmark: values.landmark.trim(), mapLink: readMapLink(values.mapLink) }); } catch { throw new Error('This could not be saved. Please try again.'); }
          setAdding(false);
        })}>
          <Field label="Name" autoComplete="name" maxLength={100} {...form.field('fullName')} />
          <Field label="Mobile number" type="tel" inputMode="tel" maxLength={20} {...form.field('phone')} />
          <Field label="Address" as="textarea" rows={2} maxLength={500} {...form.field('address')} />
          <Field label="City" maxLength={100} {...form.field('city')} />
          <PlaceFields landmark={form.values.landmark} mapLink={form.values.mapLink} onLandmark={form.set('landmark')} onMapLink={form.set('mapLink')} problem={form.problems.mapLink} />
          <Result form={form} />
          <button className="main" type="submit" disabled={form.busy}>Save address</button>
        </form>
      ) : <button className="second" type="button" onClick={() => setAdding(true)}>Add an address</button>}
    </>
  );
};

const TABS = [['login', 'Log in'], ['new', 'New account'], ['forgotten', 'Forgot password']];

const AccountView = ({ next }) => {
  const router = useRouter();
  const session = useSession();
  const [tab, setTab] = useState('login');
  // On with what the customer was doing (`next`): as soon as the account is there, and not only when
  // the database has answered, which can take long with a weak connection. Once per login.
  const waiting = useRef(false);
  const onStart = () => { waiting.current = true; };
  const onReady = () => { if (waiting.current && next) router.push(next); waiting.current = false; };
  const known = session.status === 'in' && Boolean(session.profile);
  useEffect(() => {
    if (!known || !waiting.current) return;
    waiting.current = false;
    if (next) router.push(next);
  }, [known, next, router]);

  if (session.status === 'loading') return <Waiting>Opening your account...</Waiting>;
  if (session.status === 'out') {
    return (
      <>
        <h1>Your account</h1>
        <p>Use the same email and password as in our app.</p>
        <div className="tabs" role="group" aria-label="Account">{TABS.map(([key, name]) => <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{name}</button>)}</div>
        {session.problem && <p className="problem" role="alert">{session.problem}</p>}
        {tab === 'login' && <Login onStart={onStart} onReady={onReady} />}
        {tab === 'new' && <NewAccount onStart={onStart} onReady={onReady} />}
        {tab === 'forgotten' && <Forgotten />}
        <p>Ordered without an account? <Link href="/track">Track your order</Link></p>
      </>
    );
  }
  const { user, profile, guestPhone } = session;
  return (
    <>
      <h1>{profile?.name ? `Hello ${profile.name}` : 'Your orders'}</h1>
      <p>{profile ? profile.email || user.email : `You are here as a guest with the number ${guestPhone || ''}.`}</p>
      <div className="actions"><Link className="main" href="/account/orders">My orders</Link><button className="second" type="button" onClick={logOut}>Log out</button></div>
      {profile && <><h2>My details</h2><Profile user={user} profile={profile} /><h2>Offers</h2><Offers user={user} profile={profile} /><h2>My addresses</h2><Addresses uid={user.uid} profile={profile} /></>}
      <p><Link href="/delete-account">Delete my account</Link></p>
    </>
  );
};
export default AccountView;
