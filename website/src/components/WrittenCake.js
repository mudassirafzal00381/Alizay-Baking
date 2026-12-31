'use client';
import Image from 'next/image';
import { useRef, useState } from 'react';
import { linesOf, sizeOf } from '../lib/lettering';
import Reveal from './Reveal';

const PHOTOS = { Pink: 'pink', Peach: 'peach', Blue: 'blue', Chocolate: 'chocolate', White: 'white' };

// A photo of our own cake with the visitor's words on it, written letter by letter. The photo has
// one picture for each icing. Only to look at: the field and the drawing say the same to screen readers.
const WrittenCake = ({ words, colour }) => {
  const stage = useRef(null);
  const lines = linesOf(words);
  const name = PHOTOS[colour] || 'pink';
  // The colour before stays underneath until the picture of the new one has arrived
  const [used, setUsed] = useState([name]);
  if (used[used.length - 1] !== name) setUsed([...used.filter((one) => one !== name), name]);
  const lean = (event) => {
    if (event.pointerType !== 'mouse') return;
    const box = event.currentTarget.getBoundingClientRect();
    stage.current.style.setProperty('--x', ((event.clientX - box.left) / box.width - 0.5).toFixed(3));
    stage.current.style.setProperty('--y', ((event.clientY - box.top) / box.height - 0.5).toFixed(3));
  };
  const straight = () => ['--x', '--y'].forEach((side) => stage.current.style.setProperty(side, 0));
  const before = lines.map((_, row) => lines.slice(0, row).flat().length);
  return (
    <Reveal className="written" aria-hidden="true" onPointerMove={lean} onPointerLeave={straight}>
      <div className="stage" ref={stage}>
        {used.map((one) => <Image key={one} src={`/cakes/cake-${one}.webp`} alt="" width={860} height={888} sizes="(max-width: 800px) 92vw, 560px" />)}
        <p className={name === 'white' || name === 'peach' ? 'dark' : undefined} style={{ '--size': sizeOf(lines) }} dir="auto">
          {lines.map((line, row) => (
            <span key={row}>
              {line.map((part, i) => <i key={`${i}${part}`} style={{ '--turn': before[row] + i }}>{part}</i>)}
            </span>
          ))}
        </p>
      </div>
    </Reveal>
  );
};
export default WrittenCake;
