// Words on the photo of a cake: which words stand on which line, and how large they are written.
const PLAIN = /^[\u0020-\u024f]*$/; // letters that stay readable on their own; Urdu letters join, so a line stays whole

export const linesOf = (words, most = 3) => {
  const parts = words.trim().split(/\s+/).filter(Boolean);
  const total = parts.join(' ').length;
  let lines = [];
  // The shortest line length that needs no more than three lines keeps the block compact
  for (let long = Math.max(7, ...parts.map((part) => part.length)); long <= Math.max(total, 7); long += 1) {
    lines = parts.reduce((all, part) => {
      const last = all[all.length - 1];
      if (last !== undefined && `${last} ${part}`.length <= long) return [...all.slice(0, -1), `${last} ${part}`];
      return [...all, part];
    }, []);
    if (lines.length <= most) break;
  }
  return lines.map((line) => (PLAIN.test(line) ? [...line].map((letter) => (letter === ' ' ? '\u00a0' : letter)) : [line]));
};

// Share of the width of the cake: the longest line has to stay on the coloured cream
export const sizeOf = (lines) => {
  const longest = Math.max(1, ...lines.map((line) => line.join('').length));
  return Math.min(11, Number((78 / longest).toFixed(2)), [11, 11, 10, 8.4][lines.length] || 8.4);
};
