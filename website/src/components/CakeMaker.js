'use client';
import Link from 'next/link';
import { useState } from 'react';
import { finishesOf, planCake } from '../../../customer-app/src/utils/cakePlan.js';
import { startFrom } from '../lib/client/cakeDraft';
import { datesFor } from '../lib/cakeForm';
import { useReady } from '../lib/client/useReady';
import CakeDrawing, { COLOURS, SPONGES } from './CakeDrawing';
import Estimate from './Estimate';
import WrittenCake from './WrittenCake';

const TIERS = [['One', 1], ['Two', 2], ['Three', 3], ['Four', 4]];
const TOPS = ['Candles', 'Roses', 'Cherries'];
const any = (list) => list[Math.floor(Math.random() * list.length)];

// Play with a cake and see your own words on it. The choice goes along to the page for custom cakes.
// The number of guests suggests the tiers, until the visitor chooses them.
const CakeMaker = ({ rules = {} }) => {
  const ready = useReady();
  const [colour, setColour] = useState(COLOURS[0]);
  const [sponge, setSponge] = useState(SPONGES[0]);
  const [chosen, setChosen] = useState(3); // null: as suggested for the guests
  const [guests, setGuests] = useState('');
  const [date, setDate] = useState('');
  const [finish, setFinish] = useState('');
  const [top, setTop] = useState('Candles');
  const [words, setWords] = useState('Happy Birthday');
  const text = words.trim();
  const count = /^\d{1,4}$/.test(guests) ? Number(guests) : 0;
  const plan = planCake(rules, { guests: count, tiers: chosen });
  const { tiers } = plan;
  const finishes = finishesOf(rules);
  const free = ready ? datesFor([], { kind: 'cake', occasion: '', date: '' }, rules).filter((day) => !day.note) : []; // the days of today, not of when the page was built
  const choices = (name, list, chosen, choose) => (
    <div className="pills" role="group" aria-label={name}>
      <b>{name}</b>
      {list.map(([label, value]) => <button key={label} type="button" aria-pressed={chosen === value} onClick={() => choose(value)}>{Array.isArray(value) && <i style={{ background: value[1] }} />}{label}</button>)}
    </div>
  );
  const wish = `${tiers} ${tiers === 1 ? 'tier' : 'tiers'}, ${sponge[0].toLowerCase()} sponge, ${colour[0].toLowerCase()} icing, ${top.toLowerCase()} on top.${text ? ` Words on the cake: ${text}` : ''}`;
  const surprise = () => { setColour(any(COLOURS)); setSponge(any(SPONGES)); setChosen(any(TIERS.slice(0, 3))[1]); setTop(any(TOPS)); };
  const start = () => startFrom({ guests, date, time: '', pounds: null, tiers: chosen, finish, flavour: sponge[0], colours: `${colour[0]} icing`, topping: top, message: text });
  return (
    <div className="maker">
      <div className="show">
        <WrittenCake words={text} colour={colour[0]} />
        <figure>
          <CakeDrawing tiers={tiers} colour={colour[0]} sponge={sponge[0]} top={top} words={text} label={`Drawing of a cake: ${wish}`} />
          <figcaption>The photo is our own cake with your words and icing colour. The drawing shows your tiers, sponge and topping.</figcaption>
        </figure>
      </div>
      <fieldset disabled={!ready}>
        <label htmlFor="cake-words">Words on the cake</label>
        <input id="cake-words" type="text" maxLength={26} value={words} onChange={(event) => setWords(event.target.value)} autoComplete="off" />
        {choices('Sponge', SPONGES.map((one) => [one[0], one]), sponge, setSponge)}
        {choices('Icing', COLOURS.map((one) => [one[0], one]), colour, setColour)}
        {choices('Tiers', TIERS, tiers, setChosen)}
        {choices('On top', TOPS.map((one) => [one, one]), top, setTop)}
        <div className="pair">
          <div><label htmlFor="cake-guests">Guests</label><input id="cake-guests" type="text" inputMode="numeric" maxLength={4} value={guests} autoComplete="off" onChange={(event) => { setGuests(event.target.value); setChosen(null); }} /></div>
          <div><label htmlFor="cake-date">Date</label><input id="cake-date" type="date" value={date} min={free[0]?.value} max={free[free.length - 1]?.value} onChange={(event) => setDate(event.target.value)} /></div>
        </div>
        {finishes.length > 0 && <div><label htmlFor="cake-finish">Finish</label><select id="cake-finish" value={finish} onChange={(event) => setFinish(event.target.value)}><option value="">Not sure yet</option>{finishes.map(({ name }) => <option key={name}>{name}</option>)}</select></div>}
        <Estimate rules={rules} plan={plan} finish={finish} />
        <div className="actions"><Link className="main" href="/custom-cake" onClick={start}>Ask for this cake</Link><button className="second" type="button" onClick={surprise}>Surprise me</button></div>
      </fieldset>
    </div>
  );
};
export default CakeMaker;
