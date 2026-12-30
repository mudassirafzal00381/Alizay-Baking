// Phase 4 of the website plan: every product gets its type (`category`), its occasions and its
// flavours. A PROPOSAL until the owner has approved it: see docs/Occasions_Plan.html.
// `why` for each occasion: "text" (name or description of the bakery), "photo", "saved" (already
// in the database) or "idea" (a suggestion that only the owner can confirm).
import { OCCASIONS } from '../../customer-app/src/utils/occasions.js';

const EVERY_CUPCAKE = { Birthday: 'idea', Eid: 'idea', Corporate: 'idea' };
const GIFT = { Eid: 'idea', Corporate: 'idea' };
const GRADUATION = [{ Graduation: 'text' }, ['Vanilla']];
const LOVE = { Anniversary: 'text', Engagement: 'idea' };

// id: [occasions, flavours, type]; without a type it is a cake
export const PRODUCTS = {
  '8FJnBPm7XGcWK8bfwbJy': [{ Anniversary: 'text' }, []],
  eadnbUZftTKTefuN9Jqz: [LOVE, []],
  '6GA6hyW4FMMqnrF5qRZ1': [LOVE, []],
  Y3yYuuqNlFL96FNAapUq: [LOVE, []],
  m8PkMFokVJaJkDIjVcKL: [{ 'Baby Shower': 'text' }, []],
  RR6dRH1eSRmcmWRDOY9l: [{ Birthday: 'text', 'Baby Shower': 'text', Kids: 'text' }, []],
  rBG1Kod9WRgwQiKhpcP6: [GIFT, ['Chocolate'], 'Brownies'],
  agV9sg8uHQBFKAn4i23y: [GIFT, ['Chocolate', 'Nutella'], 'Brownies'],
  '7XwKXXuJ52Rqa017dmpM': [GIFT, ['Chocolate', 'Oreo'], 'Brownies'],
  '9CD8fDbo1cf9HUZnDPgd': [{ 'Good Wishes': 'text' }, []],
  onptWApoHvgVxrlR8tPS: [{ 'Hajj & Umrah': 'text' }, []],
  XhyI1MB2CrqC1jdjyIwk: [{ 'Hajj & Umrah': 'text' }, []],
  xgO0xHR09wd8XSKKuza3: [{ Birthday: 'photo' }, ['Chocolate']],
  srn8CXsuza8pP0Xieg4L: [{}, ['Chocolate']],
  VUQSsdyVug8fQzk2mupM: [{ Birthday: 'idea' }, ['Chocolate']],
  ZLDmIVDK8SlbHbZ0lHud: [{ Birthday: 'photo' }, ['Chocolate']],
  aGk1NpCOWxvgotmhFmwK: [{ Birthday: 'idea', Anniversary: 'idea' }, ['Dark Chocolate']],
  '8w60nLHXmU0LuWGLf9Im': [GIFT, [], 'Cookies'],
  thfK8z9ytiDi3GTPViwh: [GIFT, ['Nutella'], 'Cookies'],
  r8vpE5hxiqkxtQypwDWt: [GIFT, ['Oreo'], 'Cookies'],
  '8oPa0YiDQsDPgYl5599C': [GIFT, ['Peanut Butter'], 'Cookies'],
  Sk8BlojU9CkOgONCPj53: [GIFT, ['Red Velvet'], 'Cookies'],
  gz7KSQPtFt2nlrcTUFwH: [EVERY_CUPCAKE, ['Caramel', 'Vanilla'], 'Cupcakes'],
  xCfSwIpHVQ5EiipXLnXa: [EVERY_CUPCAKE, ['Chocolate'], 'Cupcakes'],
  APVOJpwzZx5Rx651LcZW: [{ Birthday: 'idea', 'Baby Shower': 'idea', Kids: 'idea', 'Hajj & Umrah': 'saved' }, [], 'Cupcakes'],
  UumBI6hj1HMlbcx0javj: [{ Engagement: 'idea', Anniversary: 'idea' }, ['Red Velvet'], 'Cupcakes'],
  Wogv3qxnsVaiv8lTi8th: [{ Birthday: 'idea', Kids: 'idea' }, ['Vanilla'], 'Cupcakes'],
  GTu1DRft6CDyTRiLcl8e: [{ Kids: 'idea' }, [], 'Donuts'],
  tbKsSxjg2EDqXBkC661g: [{ Birthday: 'idea', Kids: 'idea' }, ['White Chocolate'], 'Donuts'],
  '429tVYXoLWiNbk1h3Axw': [{ Corporate: 'idea' }, ['Lotus Biscoff'], 'Donuts'],
  fHmbSmwVX7ZEgFnpspa3: [{ Kids: 'idea' }, ['Nutella'], 'Donuts'],
  rTuexKMJrLfzasy1cIqR: GRADUATION,
  M35NynRZbD0N42xfRLh7: GRADUATION,
  qVTwXfsv0m8OkWDKaGOu: GRADUATION,
  '8z9HvlSxdEBEqMEz1wzl': GRADUATION,
  D99nK7qB7xbtVj0D3U3Z: [{ Graduation: 'text' }, ['Vanilla']],
  bepidSzSIoxXrNcR6XXg: [{ Birthday: 'text' }, ['Vanilla']],
  iJMTgeHvDeXVX2AuZxDK: [{ Birthday: 'photo' }, ['Vanilla']],
  b7mw0jaBhDU5leSMsFQx: [{ Birthday: 'saved', Anniversary: 'idea', Eid: 'idea' }, ['Vanilla']],
  Tf0IfYqpMnp7noXukF4F: [{ Birthday: 'idea', 'Good Wishes': 'saved' }, ['Vanilla']],
  v8nBrlzu8tiZ6QXJ0R5q: [{ Wedding: 'text' }, [], 'Wedding Cakes'],
};

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const onlyNew = (item, wanted) => Object.fromEntries(Object.entries(wanted).filter(([key, value]) => !same(item[key], value)));

// A product that the owner has added since then is not in the list and stays as it is
export const groupChanges = (item, id) => {
  if (!PRODUCTS[id]) return {};
  const [why, flavours, category = 'Cakes'] = PRODUCTS[id];
  const occasions = Object.keys(why);
  return onlyNew(item, { category, occasions, occasion: occasions[0] || '', flavours });
};

// The shelves become types: four shelves of cakes become one. The old ones are switched off, not deleted.
const lower = (name) => String(name || '').trim().toLowerCase();
const TYPES = { 'chocolate cake': 'Cakes', 'cup cake': 'Cupcakes', donuts: 'Donuts', 'custom cakes': 'Custom Cakes', 'wedding cakes': 'Wedding Cakes', 'weednig cakes': 'Wedding Cakes' };
const OFF = ['vanilla cake', 'anniversary cake', 'baby cake'];
export const typeChanges = (item) => onlyNew(item, { name: TYPES[lower(item.name)] || item.name, ...(OFF.includes(lower(item.name)) ? { status: 'Inactive' } : {}) });

const buttonTarget = (category) => (['cake', ...OFF, 'chocolate cake'].includes(lower(category)) ? 'Cakes' : TYPES[lower(category)] || category);
export const buttonChanges = (item) => onlyNew(item, { label: String(item.label || '').trim(), category: buttonTarget(item.category) });

export const GROUP_RULES = { products: groupChanges, categories: typeChanges, quick_actions: buttonChanges };

// The owner's occasions that have no button yet
const slug = (name) => lower(name).replace(/[^a-z0-9]+/g, '-');
export const newOccasions = (menu) => [...OCCASIONS, ['Graduation', '🎓'], ['Hajj & Umrah', '🕋'], ['Good Wishes', '🌸']]
  .filter(([name]) => !(menu.quick_actions || []).some((item) => lower(item.label) === lower(name)))
  .map(([label, emoji]) => ({ path: `quick_actions/${slug(label)}`, data: { label, emoji, category: label === 'Wedding' ? 'Wedding Cakes' : 'Cakes', status: 'Active' } }));
