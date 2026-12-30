// Search in the menu: name, type, occasions and flavours, with small typing mistakes; the
// description only when a word is spelled right.

// Words that say nothing about a product
const SMALL_WORDS = new Set(['a', 'an', 'and', 'the', 'for', 'of', 'with', 'in', 'my', '&']);
const simple = (text) => String(text || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const joined = (text) => text.replace(/ /g, '');

// How many letters are wrong, missing, too many or in the wrong order. Stops counting above `most`.
export const mistakes = (a, b, most = 2) => {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  const rows = [Array.from({ length: b.length + 1 }, (_, i) => i)];
  for (let i = 1; i <= a.length; i += 1) {
    rows[i] = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const same = a[i - 1] === b[j - 1];
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
    }
  }
  return rows[a.length][b.length];
};
const allowed = (word) => (word.length >= 8 ? 2 : word.length >= 4 ? 1 : 0);

// "cookies" also finds "Cookie", "cupcakes" also "cup cake"
const forms = (word) => (word.length > 3 && word.endsWith('s') ? [word, word.slice(0, -1)] : [word]);

export const searchProducts = (products, text) => {
  const words = simple(text).split(' ').filter((word) => word && !SMALL_WORDS.has(word));
  if (words.length === 0) return String(text || '').trim() ? [] : products;
  const known = products.map((item) => {
    const main = simple([item.name, item.category, ...item.occasions, ...item.flavours, ...item.facts.badges].join(' '));
    return { item, name: simple(item.name), main, tight: joined(main), words: main.split(' '), more: simple(item.description) };
  });
  // Each word on its own. A mistake is assumed when no product has it as it was typed. Long words
  // are always compared like that: a name on the menu can be misspelled too.
  const hits = words.map((word) => {
    const has = (text, one) => (one.length > 2 ? text.includes(one) : ` ${text} `.includes(` ${one} `));
    const exact = known.filter(({ main, tight, more }) => forms(word).some((one) => has(main, one) || has(more, one) || (one.length > 5 && tight.includes(one))));
    if (exact.length > 0 && word.length < 7) return new Set(exact);
    const close = (one) => mistakes(word, one, allowed(word)) <= allowed(word);
    return new Set(known.filter((one) => exact.includes(one) || (allowed(word) > 0 && (one.words.some(close) || one.words.some((first, i) => i > 0 && close(one.words[i - 1] + first))))));
  });
  const place = (one) => (words.every((word) => one.name.includes(word)) ? 0 : words.every((word) => one.main.includes(word)) ? 1 : 2);
  return known.filter((one) => hits.every((hit) => hit.has(one))).sort((a, b) => place(a) - place(b)).map(({ item }) => item);
};
