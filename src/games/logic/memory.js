// Pure Memory Match logic; immutable state.
export const SIZES = {
  easy: { pairs: 6, cols: 4 },
  medium: { pairs: 8, cols: 4 },
  hard: { pairs: 12, cols: 6 },
};

export function createMemory(pairs, rng = Math.random) {
  const cards = [];
  for (let s = 0; s < pairs; s++) cards.push({ symbol: s, matched: false }, { symbol: s, matched: false });
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return { cards, flipped: [], moves: 0, matches: 0, pairs, status: 'playing' };
}

export const isMismatch = (s) => s.flipped.length === 2;

export function flip(s, i) {
  const c = s.cards[i];
  if (s.status !== 'playing' || c.matched || s.flipped.includes(i) || s.flipped.length >= 2) return s;
  const flipped = [...s.flipped, i];
  if (flipped.length < 2) return { ...s, flipped };
  const moves = s.moves + 1;
  const [a, b] = flipped;
  if (s.cards[a].symbol === s.cards[b].symbol) {
    const cards = s.cards.map((x, k) => (k === a || k === b ? { ...x, matched: true } : x));
    const matches = s.matches + 1;
    return { ...s, cards, flipped: [], moves, matches, status: matches === s.pairs ? 'won' : 'playing' };
  }
  return { ...s, flipped, moves };
}

/** Turn a mismatched pair face-down again. */
export const resolveMismatch = (s) => (s.flipped.length === 2 ? { ...s, flipped: [] } : s);
