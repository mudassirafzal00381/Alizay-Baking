import Image from 'next/image';
import Link from 'next/link';
import { categoryPath } from '../lib/format';

const Categories = ({ categories }) => (
  <ul className="kinds">{categories.map((item) => <li key={item.id}><Link href={categoryPath(item)} prefetch={false}><Image src={item.photo} alt="" width={150} height={150} /><span>{item.name}</span></Link></li>)}</ul>
);
export default Categories;
