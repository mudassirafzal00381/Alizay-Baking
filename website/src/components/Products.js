import Image from 'next/image';
import Link from 'next/link';
import { productPath, rupees } from '../lib/format';

export const Price = ({ product }) => (
  <p className="price"><b>{rupees(product.price)}</b> per {product.unit === 'lb' ? 'pound' : 'piece'}{product.discount > 0 && <> <s>{rupees(product.fullPrice)}</s></>}</p>
);

const Products = ({ products, eager = 0 }) => (
  <ul className="cards">
    {products.map((item, index) => (
      <li key={item.id}>
        <Link href={productPath(item)} prefetch={false}>
          <Image src={item.photo} alt="" width={600} height={750} sizes="(max-width: 800px) 50vw, 300px" loading={index < eager ? 'eager' : 'lazy'} />
          <h3>{item.name}</h3>
          <Price product={item} />
          <span className={item.inStock ? 'pick' : 'pick out'}>{item.inStock ? 'Choose' : 'Sold out'}</span>
        </Link>
      </li>
    ))}
  </ul>
);
export default Products;
