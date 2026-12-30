import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sameName, uniqueNames } from '../../../../customer-app/src/utils/occasions.js';
import Works from '../../components/Works';
import { worksFor } from '../../lib/occasions';
import { getShop } from '../../lib/shop';
import { pageInfo } from '../../lib/site';

export const metadata = pageInfo({ title: 'Our cakes', path: '/our-cakes', description: 'Cakes we have made, with weight, servings and what they cost.' });

// Exists only when the owner has entered cakes: an empty portfolio is no proof of anything
const OurCakes = async ({ searchParams }) => {
  const { works } = await getShop();
  if (works.length === 0) notFound();
  const names = uniqueNames(works.map(({ occasion }) => occasion));
  const asked = String([(await searchParams).occasion].flat()[0] || '');
  const chosen = names.find((name) => sameName(name, asked));
  return (
    <>
      <div className="head">
        <h1>Cakes we have made</h1>
        <p className="lead">Every photo is our own work. {works.some(({ price }) => price > 0) ? 'The price is what that cake cost: yours depends' : 'The price depends'} on its weight and design, and you get it before anything is baked.</p>
        {names.length > 1 && <ul className="chips">{[['All', '/our-cakes', !chosen], ...names.map((name) => [name, `/our-cakes?occasion=${encodeURIComponent(name)}`, name === chosen])].map(([name, path, now]) => <li key={name}><Link href={path} prefetch={false} aria-current={now ? 'page' : undefined}>{name}</Link></li>)}</ul>}
      </div>
      <div className="band"><h2 className="unseen">Photos</h2><Works works={chosen ? worksFor(chosen, works) : works} /></div>
    </>
  );
};
export default OurCakes;
