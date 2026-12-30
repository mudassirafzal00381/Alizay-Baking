'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { isCake as isCakeCategory } from '../../../customer-app/src/utils/pricing.js';
import { hoursNeeded } from '../../../customer-app/src/utils/delivery.js';
import { packOf, soldByWeight } from '../../../customer-app/src/utils/units.js';
import { addToCart, priceCart } from '../lib/client/cart';
import { useReady } from '../lib/client/useReady';
import { rupees } from '../lib/format';
import OrderBy from './OrderBy';
import PhotoField from './PhotoField';
import Quantity from './Quantity';

const ChooseProduct = ({ product, rules }) => {
  const router = useRouter();
  const ready = useReady();
  const byWeight = soldByWeight(product);
  const decorated = byWeight || isCakeCategory(product.category); // also a whole cake with one price
  const [weight, setWeight] = useState('1');
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState(null);
  const [problem, setProblem] = useState('');
  const [added, setAdded] = useState(false);

  const pounds = Number(weight);
  const weightOk = !byWeight || (pounds >= 0.5 && pounds <= 100);
  const line = {
    productId: product.id, name: product.name, quantity,
    customization: decorated ? { ...(byWeight ? { size: `${pounds}lb` } : {}), message: message.trim(), specialInstructions: notes.trim(), ...(photo ? { designImageUrl: photo } : {}) } : {},
  };
  const sum = weightOk ? priceCart([line], { [product.id]: product }).lines[0].sum : null;

  const add = (next) => {
    if (!weightOk) { setProblem('Please enter a cake weight between 0.5 and 100 pounds.'); return; }
    setProblem('');
    addToCart(line);
    if (next) router.push('/checkout'); else setAdded(true);
  };
  const change = (set) => (value) => { set(value); setAdded(false); };

  if (!product.inStock) return <p className="message">This one is sold out at the moment. <Link href="/menu">See the menu</Link></p>;
  return (
    <form className="form" onSubmit={(event) => { event.preventDefault(); add(false); }} noValidate>
      <fieldset disabled={!ready}>
      {byWeight && (
        <>
          <label><span>Weight in lb (pounds)</span>
            <input type="number" inputMode="decimal" min="0.5" max="100" step="0.5" value={weight} onChange={(e) => change(setWeight)(e.target.value)} aria-invalid={!weightOk} />
          </label>
          <div className="pills" role="group" aria-label="Quick choice of weight">{['1', '2', '3', '5'].map((one) => <button key={one} type="button" aria-pressed={weight === one} onClick={() => change(setWeight)(one)}>{one} lb</button>)}</div>
        </>
      )}
      {decorated && (
        <>
          <label><span>Message on the cake <small>(optional)</small></span><input type="text" maxLength={100} value={message} onChange={(e) => change(setMessage)(e.target.value)} placeholder="Happy Birthday Sara" /></label>
          {message.trim() && <p className="plaque" aria-hidden="true">{message}</p>}
          <label><span>Anything else we should know <small>(optional)</small></span><textarea rows={3} maxLength={1000} value={notes} onChange={(e) => change(setNotes)(e.target.value)} placeholder="Colours, less sugar, no nuts" /></label>
          <PhotoField label="Picture of the design you like" value={photo} onChange={change(setPhoto)} />
        </>
      )}
      <Quantity label={packOf(product) ? `How many (each is a ${packOf(product)})` : 'How many'} value={quantity} onChange={change(setQuantity)} />
      <OrderBy rules={rules} hours={hoursNeeded(rules, [{ product, custom: Boolean(photo) }])} />
      <p className="sum">Total <b>{sum === null ? '-' : rupees(sum)}</b></p>
      <p role="alert" className="problem">{problem}</p>
      <div className="actions"><button className="main" type="submit">Add to cart</button><button className="second" type="button" onClick={() => add(true)}>Order now</button></div>
      </fieldset>
      <p role="status" className="done">{added && <>Added to your cart. <Link href="/cart">Open the cart</Link></>}</p>
    </form>
  );
};
export default ChooseProduct;
