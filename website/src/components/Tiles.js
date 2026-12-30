import Image from 'next/image';
import Link from 'next/link';

// Pictures with a name: occasions and product types. `items`: { id, name, photo, path }.
// Up to six in one row, more in two rows of nearly the same length: never one alone in a row.
const Tiles = ({ items }) => (
  <ul className="kinds" style={{ '--in-row': items.length > 6 ? Math.ceil(items.length / 2) : Math.max(items.length, 3) }}>
    {items.map(({ id, name, photo, path }) => <li key={id}><Link href={path} prefetch={false}><Image src={photo} alt="" width={220} height={220} /><span>{name}</span></Link></li>)}
  </ul>
);
export default Tiles;
