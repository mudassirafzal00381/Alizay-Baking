// "Order something similar": what the custom cake form knows about a cake of our portfolio.
// The date, the words on it and the contact are the visitor's own, and the price is not promised.
export const similarTo = ({ title, occasion, pounds, serves, tiers, flavour }, before) => {
  const wish = `Something similar to "${title}" from your pictures.`;
  const typed = String(before?.sent ? '' : before?.notes || '').replace(/^Something similar to ".*?" from your pictures\.\s*/, '').trim();
  return {
    ...(occasion ? { occasion } : {}), ...(serves > 0 ? { guests: String(serves) } : {}), pounds: pounds > 0 ? String(pounds) : null, tiers: tiers > 0 ? Math.min(4, tiers) : null,
    flavour, notes: [wish, typed].filter(Boolean).join('\n').slice(0, 2000),
  };
};
