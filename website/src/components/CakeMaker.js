'use client';
import Link from 'next/link';
import { useState } from 'react';
import { rememberWish } from '../lib/client/wish';
import { useReady } from '../lib/client/useReady';
import CakeDrawing, { COLOURS, SPONGES } from './CakeDrawing';

const TIERS = [['One', 1], ['Two', 2], ['Three', 3]];
const TOPS = ['Candles', 'Roses', 'Cherries'];
const any = (list) => list[Math.floor(Math.random() * list.length)];

// Play with a cake and see your own words on it. The choice goes along to the page for custom cakes.
const CakeMaker = () => {
  const ready = useReady();
  const [colour, setColour] = useState(COLOURS[0]);
  const [sponge, setSponge] = useState(SPONGES[0]);
  const [tiers, setTiers] = useState(3);
  const [top, setTop] = useState('Candles');
  const [words, setWords] = useState('Happy Birthday');
  const text = words.trim();
  const choices = (name, list, chosen, choose) => (
    <div className="pills" role="group" aria-label={name}>
      <b>{name}</b>
      {list.map(([label, value]) => <button key={label} type="button" aria-pressed={chosen === value} onClick={() => choose(value)}>{Array.isArray(value) && <i style={{ background: value[1] }} />}{label}</button>)}
    </div>
  );
  const wish = `${tiers} ${tiers === 1 ? 'tier' : 'tiers'}, ${sponge[0].toLowerCase()} sponge, ${colour[0].toLowerCase()} icing, ${top.toLowerCase()} on top.${text ? ` Words on the cake: ${text}` : ''}`;
  const surprise = () => { setColour(any(COLOURS)); setSponge(any(SPONGES)); setTiers(any(TIERS)[1]); setTop(any(TOPS)); };
  return (
    <div className="maker">
      <CakeDrawing tiers={tiers} colour={colour[0]} sponge={sponge[0]} top={top} words={text} label={`Drawing of a cake: ${wish}`} />
      <fieldset disabled={!ready}>
        <label htmlFor="cake-words">Words on the cake</label>
        <input id="cake-words" type="text" maxLength={26} value={words} onChange={(event) => setWords(event.target.value)} autoComplete="off" />
        {choices('Sponge', SPONGES.map((one) => [one[0], one]), sponge, setSponge)}
        {choices('Icing', COLOURS.map((one) => [one[0], one]), colour, setColour)}
        {choices('Tiers', TIERS, tiers, setTiers)}
        {choices('On top', TOPS.map((one) => [one, one]), top, setTop)}
        <div className="actions"><Link className="main" href="/custom-cake" onClick={() => rememberWish(wish)}>Ask for this cake</Link><button className="second" type="button" onClick={surprise}>Surprise me</button></div>
      </fieldset>
    </div>
  );
};
export default CakeMaker;
