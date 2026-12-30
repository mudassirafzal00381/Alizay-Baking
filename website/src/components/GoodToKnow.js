import { perPound, servingsFor, WEIGHTS } from '../../../customer-app/src/utils/cakeChoices.js';
import { isCake } from '../../../customer-app/src/utils/pricing.js';
import { whereWords } from '../../../customer-app/src/utils/shopFacts.js';
import { CROSS_CONTACT, deliveryWords, PLEASE_ASK } from '../../../customer-app/src/utils/shopWords.js';
import { servingsText } from '../lib/filters';

const largest = WEIGHTS[WEIGHTS.length - 1];

// Everything about one product that helps to decide. What the bakery has not entered is never
// guessed: then it says so, and the admin panel lists the product under "food facts".
const GoodToKnow = ({ product, settings }) => {
  const { ingredients, contains, without, unknown, eggless, sugarFree, storage, lead } = product.facts;
  const cake = isCake(product.category);
  const groups = [
    ['What is in it', [
      ['Flavour', product.flavourChoices.length > 0 ? `You choose: ${product.flavourChoices.join(', ')}` : product.flavours.join(', ') || PLEASE_ASK],
      ['Ingredients', ingredients || PLEASE_ASK],
      ['Eggless', eggless],
      ['Sugar-free', sugarFree],
    ]],
    ['Allergens', [
      ['Contains', contains],
      ['Not in the recipe', without],
      [PLEASE_ASK, unknown],
      ['One kitchen', CROSS_CONTACT],
    ]],
    ['Size and servings', [
      cake && product.priceUnit === 'lb'
        ? ['Size guide', `1 lb is enough for ${perPound(settings)} people, ${largest} lb for ${servingsFor(largest, settings)}. It depends on how large you cut the pieces.`]
        : ['Size', servingsText(product)],
    ]],
    ['Storage, time and delivery', [
      ['Storage', storage || 'Please ask us when you order'],
      ['Preparation', lead],
      ['Delivery', `${deliveryWords(settings)} ${whereWords(settings)} Collecting it yourself is free.`],
    ]],
  ];
  return (
    <section className="good">
      <h2>Good to know</h2>
      {groups.map(([title, facts]) => (
        <div key={title}>
          <h3>{title}</h3>
          <dl>{facts.filter(([, words]) => words).map(([name, words]) => <div key={name}><dt>{name}</dt><dd>{words}</dd></div>)}</dl>
        </div>
      ))}
    </section>
  );
};
export default GoodToKnow;
