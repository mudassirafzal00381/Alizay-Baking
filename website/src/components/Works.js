import Image from 'next/image';
import { rupees } from '../lib/format';
import StartCake from './StartCake';

const factsOf = ({ pounds, serves }) => [pounds > 0 && `${pounds} lb`, serves > 0 && `for ${serves} people`].filter(Boolean).join(', ');

// Cakes the bakery has made. `brief`: a wall of pictures with the names under them, for the first page.
const Works = ({ works, brief = false }) => (
  <ul className={brief ? 'wall' : 'works'} data-count={works.length}>
    {works.map((item, index) => (
      <li key={item.id} id={brief ? undefined : `cake-${item.id}`}>
        <Image src={item.photo} alt={`${item.title}, made by us`} width={800} height={800} sizes={brief && index === 0 ? '(max-width: 800px) 100vw, 50vw' : '(max-width: 800px) 50vw, 400px'} />
        <h3>{item.title}</h3>
        {!brief && (
          <>
            <p>{[item.occasion, factsOf(item)].filter(Boolean).join(': ')}</p>
            {item.price > 0 && <p className="price"><b>{rupees(item.price)}</b> paid for this cake</p>}
            <StartCake like={item} className="second" label={`Order something similar to ${item.title}`}>Order something similar</StartCake>
          </>
        )}
      </li>
    ))}
  </ul>
);
export default Works;
