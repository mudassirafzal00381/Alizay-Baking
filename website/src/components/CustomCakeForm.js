'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { finishesOf, MAX_TIERS } from '../../../customer-app/src/utils/cakePlan.js';
import { lettersIn, MESSAGE_MAX } from '../../../customer-app/src/utils/cakeChoices.js';
import { areasOf } from '../../../customer-app/src/utils/delivery.js';
import { VENUE } from '../../../customer-app/src/utils/shopFacts.js';
import { ALLERGY_HINT, areaPrice } from '../../../customer-app/src/utils/shopWords.js';
import { normalizePhone } from '../../../customer-app/src/utils/validation.js';
import { cakeDraft, cakePhotos, EMPTY, updateDraft } from '../lib/client/cakeDraft';
import { submitOnce } from '../lib/client/server';
import { useSession } from '../lib/client/session';
import { cakeFields, datesFor, kindsOf, occasionNames, optionsOf, planOf, problemsIn, requestMessage, STEPS, summaryOf, timesFor, toRequest } from '../lib/cakeForm';
import CakePhotos from './CakePhotos';
import ConfirmChoice from './ConfirmChoice';
import Estimate, { ESTIMATE_NOTE, estimateText, tiersText } from './Estimate';
import Field from './Field';
import LayersTiers from './LayersTiers';
import WayChoice from './WayChoice';
import Waiting from './Waiting';

const NO_PHOTOS = [];
const LEAVE = <option value="">Not sure, please advise</option>;

const CustomCakeForm = ({ questions, occasions, whatsapp, rules, deposit, reply }) => {
  const session = useSession();
  const saved = cakeDraft.use();
  const photos = cakePhotos.use() || NO_PHOTOS;
  const [problems, setProblems] = useState({});
  const [problem, setProblem] = useState('');
  const [trap, setTrap] = useState('');
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const formRef = useRef(null);
  const headRef = useRef(null);

  if (saved === undefined) return <Waiting>Opening the form...</Waiting>;
  const form = { ...EMPTY, ...saved };

  if (form.sent) {
    const { number, message, account } = form.sent;
    const again = () => { cakeDraft.write(undefined); window.scrollTo(0, 0); };
    return (
      <div className="message" role="status">
        <h2>Thank you, we have your request</h2>
        <p className="number">Your reference number <b>{number}</b></p>
        <p>We look at it and send you a price. Nothing is baked before you agree. {reply}</p>
        <div className="actions">
          {whatsapp && <a className="main" href={`${whatsapp}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener">Send it on WhatsApp</a>}
          <Link className={whatsapp ? 'second' : 'main'} href={account ? '/account/orders' : `/track?order=${number}`}>See my request</Link>
          <button className="second" type="button" onClick={again}>New request</button>
        </div>
      </div>
    );
  }

  const step = Math.min(form.step, STEPS.length - 1);
  const last = step === STEPS.length - 1;
  const cake = form.kind === 'cake';
  const member = session.profile;
  const phone = form.phone || session.guestPhone || '';
  const plan = planOf(rules, form);
  const ask = { form, questions, rules, photos, member, phone };
  const { flavour, finish, layers, extra } = cakeFields(questions, form);
  const finishes = finishesOf(rules);
  const kinds = kindsOf(questions);
  const areas = areasOf(rules);
  const letters = lettersIn(form.message.trim());

  const change = (values) => {
    updateDraft(values);
    setProblem('');
    setProblems((old) => ({ ...old, ...Object.fromEntries(Object.keys(values).map((key) => [key, ''])) }));
  };
  const bind = (field) => ({ value: form[field] ?? '', onChange: (event) => change({ [field]: event.target.value }), problem: problems[field] });
  const goTo = (next) => {
    setProblems({});
    updateDraft({ step: next, reached: Math.max(form.reached, next) });
    window.requestAnimationFrame(() => { headRef.current?.focus({ preventScroll: true }); formRef.current?.scrollIntoView({ block: 'start' }); });
  };
  const show = (found, at) => {
    if (at !== step) goTo(at);
    setProblems(found);
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus()));
  };

  const send = async () => {
    // Also what was right yesterday: a date can be over when the page was left open
    const wrong = STEPS.findIndex((_name, at) => Object.keys(problemsIn(at, ask)).length > 0);
    if (wrong >= 0) { show(problemsIn(wrong, ask), wrong); return; }
    if (working.current || session.status === 'loading') return;
    working.current = true;
    setBusy(true);
    setProblem('');
    const mobile = normalizePhone(phone);
    const mustConfirm = !member && session.guestPhone !== mobile;
    try {
      const { orderNumber } = await submitOnce('requestCustomOrder', mustConfirm ? 'guest' : session.user.uid, {
        ...toRequest(ask),
        ...(member ? {} : { userName: form.name.trim() }),
        ...(mustConfirm ? { userPhone: mobile, confirmBy: form.confirmBy, ...(trap ? { trap } : {}) } : {}),
      });
      const estimate = cake ? estimateText(rules, { ...plan, finish: form.finish, way: form.way, area: form.area }) : null;
      cakePhotos.write(undefined);
      cakeDraft.write({ sent: { number: orderNumber, account: Boolean(member), message: requestMessage(orderNumber, summaryOf({ ...ask, estimate: estimate && `${estimate.total} (${ESTIMATE_NOTE})` })) } });
      window.scrollTo(0, 0);
    } catch (error) {
      setProblem(error.message);
    } finally {
      working.current = false;
      setBusy(false);
    }
  };
  const next = (event) => {
    event.preventDefault();
    if (last) { send(); return; }
    const found = problemsIn(step, ask);
    if (Object.keys(found).length > 0) show(found, step); else goTo(step + 1);
  };

  const select = (field, label, options, props) => {
    // A choice from the first page stays possible, also when the bakery's own list has another spelling
    const known = options.find((name) => name.toLowerCase() === form[field].toLowerCase());
    const all = form[field] && !known ? [...options, form[field]] : options;
    return <Field label={label} as="select" {...bind(field)} value={known || form[field]} {...props}>{LEAVE}{all.map((name) => <option key={name}>{name}</option>)}</Field>;
  };
  const free = step === 0 ? datesFor(questions, form, rules).filter((day) => !day.note) : [];
  const times = step === 0 ? timesFor(questions, form, rules) : [];

  return (
    <form className="form checkout stepped" ref={formRef} onSubmit={next} noValidate>
      <nav aria-label="Steps of your request">
        <ol className="stages">
          {STEPS.map((name, at) => (
            <li key={name} className={at < step ? 'past' : at === step ? 'now' : ''}>
              <button type="button" disabled={at > form.reached || busy} aria-current={at === step ? 'step' : undefined} onClick={() => goTo(at)}>{name}</button>
            </li>
          ))}
        </ol>
      </nav>
      <h2 ref={headRef} tabIndex={-1}>{STEPS[step]} <small>{step + 1} of {STEPS.length}</small></h2>

      {step === 0 && (
        <fieldset>
          {kinds.length > 1 && <Field label="What would you like?" as="select" {...bind('kind')}>{kinds.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</Field>}
          <Field label="Occasion" as="select" {...bind('occasion')}><option value="">Choose</option>{occasionNames(occasions).map((name) => <option key={name}>{name}</option>)}</Field>
          <Field label="Date" type="date" min={free[0]?.value} max={free[free.length - 1]?.value} {...bind('date')} />
          {free.length > 0 && <p className="help">You can choose a day from {free[0].label} to {free[free.length - 1].label}.</p>}
          <Field label="Time" as="select" {...bind('time')} disabled={!form.date}><option value="">{form.date ? 'Choose' : 'Choose a date first'}</option>{times.map(({ value, label, note }) => <option key={value} value={value} disabled={Boolean(note)}>{label}{note && ` (${note})`}</option>)}</Field>
        </fieldset>
      )}

      {step === 1 && (
        <fieldset>
          <Field label="How many guests?" type="text" inputMode="numeric" maxLength={4} autoComplete="off" {...bind('guests')} />
          {cake && (
            <>
              <Field label="Weight in lb" type="text" inputMode="decimal" maxLength={6} autoComplete="off" {...bind('pounds')} value={form.pounds ?? (Number(form.guests) > 0 || form.tiers ? String(plan.pounds) : '')} />
              <div className="sizes names" role="radiogroup" aria-label="Tiers">
                <b>Tiers</b>
                <div>{Array.from({ length: MAX_TIERS }, (_, i) => i + 1).map((count) => <label key={count}><input type="radio" name="tiers" checked={plan.tiers === count} onChange={() => change({ tiers: count })} /><b>{tiersText(count)}</b>{count === plan.suggestedTiers && <span>We suggest</span>}</label>)}</div>
              </div>
              {(form.pounds !== null || form.tiers) && <button className="link" type="button" onClick={() => change({ pounds: null, tiers: null })}>Use the suggestion for my guests</button>}
              {!plan.enough && <p className="message" role="status">{plan.pounds} lb can be too little for {form.guests} guests.</p>}
              {!plan.stands && <p className="message" role="status">{tiersText(plan.tiers)} usually need {plan.least} lb or more. We will tell you what is possible.</p>}
              {select('layers', 'Layers inside each tier', layers.length > 0 ? layers : ['1 Layer', '2 Layers', '3 Layers', '4+ Layers'])}
              <LayersTiers />
            </>
          )}
        </fieldset>
      )}

      {step === 2 && (
        <fieldset>
          {cake && (
            <>
              {flavour.length > 0 ? select('flavour', 'Flavour', flavour) : <Field label="Flavour" maxLength={100} {...bind('flavour')} />}
              <Field label="Filling (optional)" maxLength={100} placeholder="For example fresh cream or chocolate" {...bind('filling')} />
              {finishes.length > 0 ? select('finish', 'Finish', finishes.map(({ name }) => name)) : select('finish', 'Finish', finish.length > 0 ? finish : ['Cream', 'Fondant'])}
              <Field label="Colours (optional)" maxLength={100} {...bind('colours')} />
              <Field label="On top (optional)" maxLength={200} placeholder="For example roses, candles or a figure" {...bind('topping')} />
              <Field label="Words on the cake (optional)" maxLength={200} autoComplete="off" {...bind('message')} />
              <p className="help">{letters} of {MESSAGE_MAX} letters</p>
              {letters > 0 && letters <= MESSAGE_MAX && <p className="plaque" aria-hidden="true">{form.message}</p>}
            </>
          )}
          {extra.map((field) => {
            const options = optionsOf(field);
            const common = { label: field.type === 'select' && options.length > 0 ? field.name : `${field.name} (optional)`, value: form.answers[field.name] || '', onChange: (event) => change({ answers: { ...form.answers, [field.name]: event.target.value } }) };
            return field.type === 'select' && options.length > 0
              ? <Field key={field.name} as="select" {...common}>{LEAVE}{options.map((name) => <option key={name}>{name}</option>)}</Field>
              : <Field key={field.name} maxLength={300} placeholder={options.length > 0 ? `For example ${options.slice(0, 3).join(', ')}` : ''} {...common} />;
          })}
          <CakePhotos photos={photos} onChange={(edit) => { const list = edit(cakePhotos.read() || NO_PHOTOS); cakePhotos.write(list.length > 0 ? list : undefined); }} />
          <Field label="Allergies, or eggless (optional)" maxLength={300} {...bind('allergies')} />
          <p className="help">{ALLERGY_HINT}</p>
          <Field label="Your budget in PKR (optional)" inputMode="numeric" maxLength={10} autoComplete="off" {...bind('budget')} />
          <Field label="Anything else (optional)" as="textarea" rows={3} maxLength={2000} {...bind('notes')} />
        </fieldset>
      )}

      {step === 3 && (
        <>
          <WayChoice value={form.way} problem={problems.way} remember={(way) => change({ way })} />
          {form.way === 'delivery' && (
            <fieldset>
              {areas.length > 0 && <Field label="Area" as="select" {...bind('area')}><option value="">Choose your area</option>{areas.map((area) => <option key={area.name} value={area.name}>{area.name} ({areaPrice(area)})</option>)}</Field>}
              <Field label="Hall or venue (optional)" maxLength={150} {...bind('venue')} />
              <Field label="Address" as="textarea" rows={2} maxLength={500} autoComplete="street-address" {...bind('address')} />
              <Field label="Landmark (optional)" maxLength={150} placeholder="Opposite the school" {...bind('landmark')} />
              <p className="help">{VENUE.replace(/^Yes, we/, 'We')}</p>
            </fieldset>
          )}
        </>
      )}

      {step === 4 && (
        <fieldset>
          {member ? <p>We answer <b>{member.name}</b>{member.phone && <> at {member.phone}</>}, from your account.</p> : (
            <>
              <Field label="Name" autoComplete="name" maxLength={100} {...bind('name')} />
              <Field label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="0300-1234567" {...bind('phone')} value={phone} />
              <p className="help">Have an account? <Link href="/account?next=/custom-cake">Log in</Link>. What you have entered here stays.</p>
            </>
          )}
          <b>How may we answer you?</b>
          <ConfirmChoice value={form.confirmBy} onChange={(confirmBy) => change({ confirmBy })} trap={trap} onTrap={setTrap} />
          {reply && <p className="help">{reply}</p>}
        </fieldset>
      )}

      {last && (
        <div className="review">
          {summaryOf(ask).map(([at, rows]) => (
            <section key={at}>
              <h3>{STEPS[at]}</h3>
              <button className="link" type="button" disabled={busy} onClick={() => goTo(at)}>Change<span className="unseen"> {STEPS[at].toLowerCase()}</span></button>
              <dl>{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
            </section>
          ))}
          {/* pictures of the customer, only in this browser: there is nothing to optimise */}
          {photos.length > 0 && <div className="shots">{photos.map((photo, i) => <img key={i} src={photo} alt={`Your picture ${i + 1}`} width={96} height={96} />)}</div>}
        </div>
      )}

      {cake && step > 0 && (Number(form.guests) > 0 || form.pounds) && plan.pounds > 0 && <Estimate rules={rules} plan={plan} finish={form.finish} way={form.way} area={form.area} />}
      {last && <p>Nothing is baked before you agree to the price. {deposit}</p>}
      <div className="end-of-form stay">
      {cake && step > 0 && plan.pounds > 0 && <p className="phone-only"><b>{plan.pounds} lb in {tiersText(plan.tiers)}</b></p>}
      <p className="problem" role="alert">{problem}{problem && whatsapp && <> <a href={`${whatsapp}?text=${encodeURIComponent('Assalam o Alaikum, I would like a custom cake.')}`} target="_blank" rel="noopener">Ask on WhatsApp</a></>}</p>
      {busy && <p className="help" role="status">Sending your request. Please keep this page open.</p>}
      <div className="actions">
        <button className="main" type="submit" disabled={busy || (last && session.status === 'loading')}>{!last ? 'Next' : busy ? 'Sending...' : problem ? 'Try again' : 'Ask for a price'}</button>
        {step > 0 && <button className="second" type="button" disabled={busy} onClick={() => goTo(step - 1)}>Back</button>}
      </div>
      </div>
    </form>
  );
};
export default CustomCakeForm;
