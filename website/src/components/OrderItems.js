import Image from 'next/image';
import { rupees } from '../lib/format';
import { chosenFlavour } from '../../../customer-app/src/utils/cakeChoices.js';
import { unitPrice, weightOf } from './CartView';

// What the bakery has to know about one line, as pairs: Weight, Message, Note...
const factsOf = ({ customization = {}, ...line }) => [
  ['Weight', weightOf({ customization, quantity: line.quantity })],
  ['Flavour', chosenFlavour(customization.flavor)],
  ['Message on the cake', customization.message && `"${customization.message}"`],
  ['Note', customization.specialInstructions],
  ['Design', customization.designImageUrl && 'your picture'],
  ['Price', unitPrice(line)],
].filter(([, value]) => value);
export const summaryOf = (line) => ({ name: line.product?.name || line.name, quantity: line.quantity, sum: line.available === false ? null : line.sum, photo: line.product?.photo || '', photoAlt: line.product?.photoAlt || '', facts: factsOf(line) });

// The order with photo, weight and message, before and after ordering
const OrderItems = ({ items }) => (
  <ul className="summary">
    {items.map((item, index) => (
      <li key={index}>
        {item.photo && <Image src={item.photo} alt={item.photoAlt} width={72} height={72} />}
        <div>
          <strong>{item.quantity} x {item.name}</strong>
          {(item.facts || []).map(([name, value]) => <span key={name}>{name}: {value}</span>)}
        </div>
        <b>{item.sum === null ? 'Sold out' : rupees(item.sum)}</b>
      </li>
    ))}
  </ul>
);
export default OrderItems;
