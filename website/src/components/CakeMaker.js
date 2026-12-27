'use client';
import Link from 'next/link';
import { useState } from 'react';
import { rememberWish } from '../lib/client/wish';
import { useReady } from '../lib/client/useReady';

// [name, icing, its shadow]
const COLOURS = [['Pink', '#f58fb0', '#d9688f'], ['Peach', '#fec76a', '#e8a53b'], ['Blue', '#6fbbe8', '#3f93c6'], ['Chocolate', '#6b3a2a', '#4b2519'], ['White', '#fffaf4', '#e9d5cf']];
// [name, sponge, letters on it]
const SPONGES = [['Vanilla', '#ffe2ad', '#5e1733'], ['Chocolate', '#8a5138', '#fff3e0'], ['Red velvet', '#b5243c', '#fff3e0']];
const TIERS = [['One', 1], ['Two', 2], ['Three', 3]];
const TOPS = ['Candles', 'Roses', 'Cherries'];
const HEIGHT = 84;
const SPRINKLES = ['#fff', '#1b5f8f', '#fed387', '#c8193c'];
const any = (list) => list[Math.floor(Math.random() * list.length)];

const Tier = ({ y, half, colour: [, icing, shade], sponge }) => {
  const [left, right] = [200 - half, 200 + half];
  const pearls = Math.round(half / 5);
  const step = half / 4; // eight drips, long and short
  const drips = [14, 4, 18, 8, 15, 3, 19, 10].map((long, i) => {
    const x = right - i * step;
    return `V${y + long} a${step / 2} ${step / 2} 0 0 1 ${-step} 0 V${y + 8} H${x - step}`;
  }).join(' ');
  return (
    <g>
      <path d={`M${left} ${y} V${y + HEIGHT} A${half} 16 0 0 0 ${right} ${y + HEIGHT} V${y} Z`} fill={sponge} />
      <path d={`M${left} ${y} H${right} ${drips} Z`} fill={icing} />
      <path d={`M${left} ${y} V${y + HEIGHT} A${half} 16 0 0 0 ${right} ${y + HEIGHT} V${y} Z`} fill="url(#round)" />
      <ellipse cx="200" cy={y} rx={half} ry="16" fill={icing} />
      <ellipse cx="200" cy={y} rx={half - 12} ry="10" fill={shade} opacity=".28" />
      {Array.from({ length: 16 }, (_, i) => {
        const [turn, away] = [i * 2.4, 0.72 + (i % 3) * 0.09]; // a ring of sprinkles near the edge
        const [x, low] = [200 + Math.round(half * away * Math.cos(turn)), y + Math.round(13 * away * Math.sin(turn))];
        return <rect key={i} x={x - 4} y={low - 1.5} width="8" height="3" rx="1.5" fill={SPRINKLES[i % 4]} transform={`rotate(${i * 47} ${x} ${low})`} />;
      })}
      {Array.from({ length: pearls + 1 }, (_, i) => {
        const turn = (Math.PI * i) / pearls; // piped pearls around the foot
        return <circle key={i} cx={Math.round(200 + half * Math.cos(turn))} cy={Math.round(y + HEIGHT + 16 * Math.sin(turn))} r="7" fill={icing} stroke={shade} strokeOpacity=".45" />;
      })}
    </g>
  );
};

const Top = ({ kind, y }) => [152, 176, 200, 224, 248].map((x, i) => {
  const low = y + (i % 2) * 5;
  if (kind === 'Candles') return <g key={x}><rect x={x - 4} y={low - 42} width="8" height="42" rx="3" fill={i % 2 ? '#1b5f8f' : '#b24c6e'} /><path className="flame" d={`M${x} ${low - 64} q10 12 0 20 q-10 -8 0 -20`} fill="#ff9d2e" /></g>;
  if (kind === 'Roses') return <g key={x}><circle cx={x} cy={low - 8} r="14" fill="#e0527f" /><circle cx={x + 1} cy={low - 9} r="9" fill="#f58fb0" /><circle cx={x} cy={low - 9} r="4" fill="#b8325f" /></g>;
  return <g key={x}><path d={`M${x} ${low - 14} q4 -20 14 -24`} stroke="#4f7a3a" strokeWidth="3" fill="none" /><circle cx={x} cy={low - 8} r="11" fill="#c8193c" /><circle cx={x - 4} cy={low - 12} r="3" fill="#ffb3c1" /></g>;
});

// Play with a cake and see your own words on it. The choice goes along to the page for custom cakes.
const CakeMaker = () => {
  const ready = useReady();
  const [colour, setColour] = useState(COLOURS[0]);
  const [sponge, setSponge] = useState(SPONGES[0]);
  const [tiers, setTiers] = useState(3);
  const [top, setTop] = useState('Candles');
  const [words, setWords] = useState('Happy Birthday');
  const bottom = 368 - HEIGHT;
  const text = words.trim();
  const size = Math.min(34, 430 / Math.max(6, text.length));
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
      <svg viewBox="0 40 400 400" role="img" aria-label={`Drawing of a cake: ${wish}`}>
        <defs><linearGradient id="round"><stop offset="0" stopColor="#5e1733" stopOpacity=".16" /><stop offset=".28" stopColor="#fff" stopOpacity=".22" /><stop offset=".6" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#5e1733" stopOpacity=".28" /></linearGradient></defs>
        <path d="M170 384 H230 L246 424 H154 Z" fill="#1b5f8f" /><ellipse cx="200" cy="424" rx="62" ry="10" fill="#1b5f8f" />
        <ellipse cx="200" cy="384" rx="186" ry="18" fill="#2f86c0" /><ellipse cx="200" cy="378" rx="186" ry="16" fill="#8fd0f5" />
        {Array.from({ length: tiers }, (_, i) => <g key={i} className="tier"><Tier y={bottom - i * HEIGHT} half={150 - i * 38} colour={colour} sponge={sponge[1]} /></g>)}
        <g key={`${top}${tiers}`} className="tier"><Top kind={top} y={bottom - (tiers - 1) * HEIGHT} /></g>
        <text x="200" y={bottom + 78} textAnchor="middle" fontSize={size} fill={sponge[2]}>{text}</text>
      </svg>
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
