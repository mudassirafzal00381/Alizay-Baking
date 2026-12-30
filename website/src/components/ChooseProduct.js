'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { amountWords, chosenFlavour, flavourChoicesOf, isFlavour, lettersIn, MESSAGE_MAX, poundsOf, servingsFor, WEIGHTS } from '../../../customer-app/src/utils/cakeChoices.js';
import { isCake as isCakeCategory } from '../../../customer-app/src/utils/pricing.js';
import { hoursNeeded } from '../../../customer-app/src/utils/delivery.js';
import { sameName } from '../../../customer-app/src/utils/occasions.js';
import { packOf, soldByWeight } from '../../../customer-app/src/utils/units.js';
import { addToCart, priceCart, updateLine } from '../lib/client/cart';
import { useReady } from '../lib/client/useReady';
import { rupees } from '../lib/format';
import OrderBy from './OrderBy';
import PhotoField from './PhotoField';
import Quantity from './Quantity';

// Is there more to choose than how many?
export const hasChoices = (product) => soldByWeight(product) || isCakeCategory(product.category) || flavourChoicesOf(product).length > 0;

// On the page of a product, and in the cart to change a line (`line`, then `onDone` closes it)
const ChooseProduct = ({ product, rules, line: saved, onDone }) => {
  const router = useRouter();
  const ready = useReady();
  const id = useId();
  const form = useRef(null);
  const byWeight = soldByWeight(product);
  const cake = isCakeCategory(product.category);
  const decorated = byWeight || cake; // also a whole cake with one price
  const flavours = flavourChoicesOf(product);
  const old = saved?.customization || {};
  const [size, setSize] = useState(byWeight ? (old.size ? poundsOf(old.size) : 1) : 1); // NaN: has to be chosen again
  const [flavour, setFlavour] = useState(isFlavour(product, chosenFlavour(old.flavor)) ? chosenFlavour(old.flavor) : '');
  const [quantity, setQuantity] = useState(saved?.quantity || 1);
  const [message, setMessage] = useState(old.message || '');
  const [notes, setNotes] = useState(old.specialInstructions || '');
  const [photo, setPhoto] = useState(old.designImageUrl || null);
  const [problem, setProblem] = useState('');
  const [added, setAdded] = useState(false);

  const letters = lettersIn(message.trim());
  const tooLong = letters > MESSAGE_MAX;
  // A cart from before the buttons, or the app, can have another weight: it stays possible
  const sizes = size > 0 && !WEIGHTS.includes(size) ? [...WEIGHTS, size].sort((a, b) => a - b) : WEIGHTS;
  const lineOf = (pounds, count) => ({
    productId: product.id, name: product.name, quantity: count,
    customization: {
      ...(byWeight ? { size: `${pounds}lb` } : {}),
      ...(flavours.length > 0 ? { flavor: flavours.find((name) => sameName(name, flavour)) || '' } : {}),
      ...(decorated ? { message: message.trim(), specialInstructions: notes.trim(), ...(photo ? { designImageUrl: photo } : {}) } : {}),
    },
  });
  const priceOf = (pounds, count) => priceCart([{ ...lineOf(pounds, count), customization: { size: `${pounds}lb` } }], { [product.id]: product }).lines[0].sum;
  const sum = size > 0 ? priceOf(size, quantity) : null;

  // The message stands next to the button; the page moves to what is missing
  const showWrong = () => window.requestAnimationFrame(() => (form.current?.querySelector('[aria-invalid="true"]') || form.current?.querySelector('.sizes > div:not(:has(:checked)) input'))?.focus());
  const add = (next) => {
    const found = !(size > 0) ? 'Please choose a weight.' : flavours.length > 0 && !flavour ? 'Please choose a flavour.'
      : tooLong ? `Please shorten the message on the cake to ${MESSAGE_MAX} letters.` : '';
    setProblem(found);
    if (found) { showWrong(); return; }
    const line = lineOf(size, quantity);
    if (saved) { updateLine(saved.lineId, line); onDone(); return; }
    addToCart(line);
    if (next) router.push('/checkout'); else setAdded(true);
  };
  const change = (set) => (value) => { set(value); setAdded(false); setProblem(''); };

  if (!product.inStock) return <p className="message">This one is sold out at the moment. <Link href="/menu">See the menu</Link></p>;
  return (
    <form className="form" ref={form} onSubmit={(event) => { event.preventDefault(); add(false); }} noValidate>
      <fieldset disabled={!ready}>
      {byWeight && (
        <fieldset className="sizes">
          <legend>{cake ? 'Weight of one cake' : 'Weight'}</legend>
          <div>
            {sizes.map((pounds) => (
              <label key={pounds}>
                <input type="radio" name={`${id}-size`} value={pounds} checked={size === pounds} onChange={() => change(setSize)(pounds)} />
                <b>{pounds} lb</b>{cake && <span>{servingsFor(pounds, rules)}</span>}<span>{rupees(priceOf(pounds, 1))}</span>
              </label>
            ))}
            {cake && <Link href="/custom-cake"><b>Need a larger cake?</b><span>Ask for a custom cake</span></Link>}
          </div>
        </fieldset>
      )}
      {flavours.length > 0 && (
        <fieldset className="sizes names">
          <legend>Flavour</legend>
          <div>
            {flavours.map((name) => <label key={name}><input type="radio" name={`${id}-flavour`} value={name} checked={sameName(flavour, name)} onChange={() => change(setFlavour)(name)} /><b>{name}</b></label>)}
          </div>
        </fieldset>
      )}
      {decorated && (
        <>
          <div className="field">
            <label htmlFor={`${id}-message`}><span>Message on the cake <small>(optional)</small></span></label>
            <input id={`${id}-message`} type="text" value={message} onChange={(e) => change(setMessage)(e.target.value)} placeholder="Happy Birthday Sara" aria-invalid={tooLong} aria-describedby={`${id}-count`} />
            <p id={`${id}-count`} className={tooLong ? 'problem' : 'help'}>{letters} of {MESSAGE_MAX} letters{tooLong && `, ${letters - MESSAGE_MAX} too many`}</p>
          </div>
          {message.trim() && !tooLong && <p className="plaque" aria-hidden="true">{message}</p>}
          <label><span>Anything else we should know <small>(optional)</small></span><textarea rows={3} maxLength={1000} value={notes} onChange={(e) => change(setNotes)(e.target.value)} placeholder="Colours, less sugar, no nuts" /></label>
          <PhotoField label="Picture of the design you like" value={photo} onChange={change(setPhoto)} />
        </>
      )}
      <Quantity label={packOf(product) ? `How many (each is a ${packOf(product)})` : cake ? 'How many cakes' : 'How many'} value={quantity} onChange={change(setQuantity)} />
      {!saved && <OrderBy rules={rules} hours={hoursNeeded(rules, [{ product, custom: Boolean(photo) }])} />}
      <div className={saved ? 'end-of-form' : 'end-of-form buy'}>
      <p className="sum">{size > 0 && <span>{amountWords(product, quantity, size)}</span>}Total <b>{sum === null ? '-' : rupees(sum)}</b></p>
      <p role="alert" className="problem">{problem}</p>
      {saved
        ? <div className="actions"><button className="main" type="submit">Save changes</button><button className="second" type="button" onClick={onDone}>Cancel</button></div>
        : <div className="actions"><button className="main" type="submit">Add to cart</button><button className="second" type="button" onClick={() => add(true)}>Order now</button></div>}
      {!saved && <p role="status" className="done">{added && <>Added to your cart. <Link href="/cart">Open the cart</Link></>}</p>}
      </div>
      </fieldset>
    </form>
  );
};
export default ChooseProduct;
