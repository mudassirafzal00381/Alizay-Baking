import Image from 'next/image';
import Link from 'next/link';
import { perUnit } from '../../../customer-app/src/utils/units.js';
import { leadText, servingsText } from '../lib/filters';
import { productPath, rupees } from '../lib/format';

export const Price = ({ product }) => (
  <p className="price"><b>{rupees(product.price)}</b> {perUnit(product)}{product.discount > 0 && <> <s>{rupees(product.fullPrice)}</s></>}</p>
);

const Products = ({ products, eager = 0, first = false }) => (
  <ul className={first ? 'cards first' : 'cards'}>
    {products.map((item, index) => (
      <li key={item.id}>
        <Link href={productPath(item)} prefetch={false}>
          <Image src={item.photo} alt={item.photoAlt} width={800} height={800} sizes={first && index === 0 ? '(max-width: 1000px) 100vw, 50vw' : '(max-width: 800px) 50vw, 300px'} loading={index < eager ? 'eager' : 'lazy'} />
          <h3>{item.name}</h3>
          <Price product={item} />
          {item.rating.count > 0 && <p className="stars">{item.rating.average} out of 5 ({item.rating.count} {item.rating.count === 1 ? 'review' : 'reviews'})</p>}
          {item.description && <p className="blurb">{item.description}</p>}
          <ul className="know">
            {[servingsText(item), leadText(item.leadHours)].filter(Boolean).map((words) => <li key={words}>{words}</li>)}
            {item.occasions.length > 0 && <li>Best for: {item.occasions.slice(0, 3).join(', ')}</li>}
          </ul>
          <span className={item.inStock ? 'pick' : 'pick out'}>{item.inStock ? 'Choose' : 'Sold out'}</span>
        </Link>
      </li>
    ))}
  </ul>
);
export default Products;
