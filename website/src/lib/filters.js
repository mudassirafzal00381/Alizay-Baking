// The filters of the menu. They live in the address (/menu?occasion=Birthday&price=0-500), so
// that Back, a bookmark and a link sent to somebody show the same products.
import { occasionsOf, sameName, uniqueNames } from '../../../customer-app/src/utils/occasions.js';
import { FACTS } from '../../../customer-app/src/utils/shopFacts.js';
import { hoursText } from '../../../customer-app/src/utils/shopWords.js';
import { searchProducts } from './search.js';

const amount = (number) => number.toLocaleString('en-US');
const between = (from, to) => ({ price }) => price >= from && price <= to;
const PRICES = [['0-500', 'Up to PKR 500', between(0, 500)], ['501-1500', `PKR 501 to ${amount(1500)}`, between(500.01, 1500)],
  ['1501-3000', `PKR ${amount(1501)} to ${amount(3000)}`, between(1500.01, 3000)], ['3001', `Above PKR ${amount(3000)}`, between(3000.01, Infinity)]];

// Pieces in what the price is for. A cake is sold by weight: the customer chooses how much.
const pieces = ({ priceUnit, unitCount }) => ({ piece: 1, dozen: 12, box: unitCount || 0 }[priceUnit]);
const enough = (from, to) => (item) => (item.priceUnit === 'lb' ? from >= 4 : pieces(item) >= from && pieces(item) <= to);
const PEOPLE = [['1', 'One person', enough(1, 1)], ['4', '4 to 6 people', enough(4, 6)], ['7', '7 to 12 people', enough(7, 12)], ['13', 'More than 12 people', enough(13, Infinity)]];

const lowest = (a, b) => a.price - b.price;
const SORTS = [['price-low', 'Lowest price', lowest], ['price-high', 'Highest price', (a, b) => lowest(b, a)], ['soonest', 'Shortest preparation', (a, b) => a.leadHours - b.leadHours], ['name', 'Name, A to Z', (a, b) => a.name.localeCompare(b.name)]];

export const servingsText = (item) => {
  if (item.priceUnit === 'lb') return `1 lb serves ${FACTS.servings}`;
  const count = pieces(item);
  return count > 1 ? `${count} pieces` : count === 1 ? 'Single piece' : '';
};
export const leadText = (hours) => (hours > 0 ? `Order ${hoursText(hours)} ahead` : '');

// The filters with their choices. Only choices that find something and do not find everything.
export const filterList = ({ products, occasions, categories }) => {
  const named = (names, has) => uniqueNames(names).map((name) => [name, name, (item) => has(item, name)]);
  const leads = [...new Set(products.map(({ leadHours }) => leadHours))].sort((a, b) => a - b);
  return [
    { key: 'occasion', label: 'Occasion', any: 'Any occasion', choices: named(occasions, (item, name) => occasionsOf(item).some((one) => sameName(one, name))) },
    { key: 'type', label: 'Type', any: 'Any type', choices: named(categories.map(({ name }) => name), (item, name) => sameName(item.category, name)) },
    { key: 'price', label: 'Price shown', any: 'Any price', choices: PRICES },
    { key: 'people', label: 'Servings', any: 'Any number', choices: PEOPLE },
    { key: 'ready', label: 'Preparation', any: 'Any time', choices: leads.map((hours) => [String(hours), `${hoursText(hours)} or less`, (item) => item.leadHours <= hours]) },
    { key: 'eggless', label: 'Eggless', any: 'With or without egg', choices: [['yes', 'Eggless', (item) => item.facts.badges.includes('Eggless')]] },
  ].map((filter) => ({ ...filter, choices: filter.choices.filter(([, , fits]) => { const found = products.filter(fits).length; return found > 0 && (found < products.length || filter.key === 'occasion' || filter.key === 'type'); }) }))
    .filter(({ choices }) => choices.length > 0);
};

const first = (value) => String([value].flat()[0] ?? '').trim().slice(0, 80);
// What the address asks for: { q, occasion, type, ..., sort }. What is not a choice is left out.
export const readFilters = (params, list) => {
  const chosen = Object.fromEntries(list.map(({ key, choices }) => [key, choices.find(([value]) => sameName(value, first(params[key])))?.[0]]));
  const sort = SORTS.find(([value]) => value === first(params.sort))?.[0];
  return Object.fromEntries(Object.entries({ q: first(params.q), ...chosen, sort }).filter(([, value]) => value));
};
export const menuPath = (filters = {}) => { const query = new URLSearchParams(filters).toString(); return query ? `/menu?${query}` : '/menu'; };
// The same list for the form in the browser, which cannot be given functions
export const formList = (list) => list.map(({ choices, ...filter }) => ({ ...filter, choices: choices.map(([value, words]) => [value, words]) }));
export const sortChoices = SORTS.map(([value, label]) => [value, label]);

export const findProducts = (products, filters, list) => {
  const found = list.reduce((left, { key, choices }) => (filters[key] ? left.filter(choices.find(([value]) => value === filters[key])[2]) : left), searchProducts(products, filters.q));
  const sort = SORTS.find(([value]) => value === filters.sort);
  return sort ? [...found].sort(sort[2]) : found;
};

// One chip for everything that is switched on, with the address without it
export const activeChips = (filters, list) => {
  const without = (key) => menuPath(Object.fromEntries(Object.entries(filters).filter(([other]) => other !== key)));
  return [
    ...(filters.q ? [{ key: 'q', label: `"${filters.q}"`, path: without('q') }] : []),
    ...list.filter(({ key }) => filters[key]).map(({ key, label, choices }) => {
      const words = choices.find(([value]) => value === filters[key])[1];
      return { key, label: ['occasion', 'type', 'eggless'].includes(key) ? words : `${label}: ${words}`, path: without(key) };
    }),
  ];
};
