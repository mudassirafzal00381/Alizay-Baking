// A drawn cake, for the cake maker and wherever the website has no photo of its own to show.
import { useId } from 'react';

// [name, icing, its shadow]
export const COLOURS = [['Pink', '#f58fb0', '#d9688f'], ['Peach', '#fec76a', '#e8a53b'], ['Blue', '#6fbbe8', '#3f93c6'], ['Chocolate', '#6b3a2a', '#4b2519'], ['White', '#fffaf4', '#e9d5cf']];
// [name, sponge, letters on it]
export const SPONGES = [['Vanilla', '#ffe2ad', '#5e1733'], ['Chocolate', '#8a5138', '#fff3e0'], ['Red velvet', '#b5243c', '#fff3e0']];
const HEIGHT = 84;
const SPRINKLES = ['#fff', '#1b5f8f', '#fed387', '#c8193c'];

const Tier = ({ y, half, colour: [, icing, shade], sponge, light }) => {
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
      <path d={`M${left} ${y} V${y + HEIGHT} A${half} 16 0 0 0 ${right} ${y + HEIGHT} V${y} Z`} fill={`url(#${light})`} />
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

const named = (list, name) => list.find(([label]) => label === name) || list[0];

// Without a `label` it is only decoration, and screen readers skip it
const CakeDrawing = ({ tiers = 3, colour = 'Pink', sponge = 'Vanilla', top = 'Candles', words = '', label }) => {
  const light = useId();
  const [, crumb, ink] = named(SPONGES, sponge);
  const bottom = 368 - HEIGHT;
  const highest = bottom - (tiers - 1) * HEIGHT;
  const size = Math.max(400, 498 - highest); // four tiers are higher than wide
  return (
    <svg className="drawn" viewBox={`${200 - size / 2} ${Math.round((highest - 64 + 434) / 2 - size / 2)} ${size} ${size}`} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <defs><linearGradient id={light}><stop offset="0" stopColor="#5e1733" stopOpacity=".16" /><stop offset=".28" stopColor="#fff" stopOpacity=".22" /><stop offset=".6" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#5e1733" stopOpacity=".28" /></linearGradient></defs>
      <path d="M170 384 H230 L246 424 H154 Z" fill="#1b5f8f" /><ellipse cx="200" cy="424" rx="62" ry="10" fill="#1b5f8f" />
      <ellipse cx="200" cy="384" rx="186" ry="18" fill="#2f86c0" /><ellipse cx="200" cy="378" rx="186" ry="16" fill="#8fd0f5" />
      {Array.from({ length: tiers }, (_, i) => <g key={i} className="tier"><Tier y={bottom - i * HEIGHT} half={150 - i * (tiers > 3 ? 30 : 38)} colour={named(COLOURS, colour)} sponge={crumb} light={light} /></g>)}
      <g key={`${top}${tiers}`} className="tier"><Top kind={top} y={highest} /></g>
      <text x="200" y={bottom + 78} textAnchor="middle" fontSize={Math.min(34, 430 / Math.max(6, words.length))} fill={ink}>{words}</text>
    </svg>
  );
};
export default CakeDrawing;
