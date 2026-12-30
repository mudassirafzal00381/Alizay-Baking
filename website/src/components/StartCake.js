'use client';
import Link from 'next/link';
import { cakeDraft, startFrom } from '../lib/client/cakeDraft';
import { similarTo } from '../lib/similar';

// Opens the custom cake form with something already chosen: only the occasion, or a cake from
// our portfolio. What the visitor has typed before stays.
const StartCake = ({ occasion, like, className = 'main', label, children }) => (
  <Link className={className} href="/custom-cake" prefetch={false} aria-label={label} onClick={() => startFrom(like ? similarTo(like, cakeDraft.read()) : { occasion })}>{children}</Link>
);
export default StartCake;
