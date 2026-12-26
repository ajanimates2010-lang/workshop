export const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

/** Returns {player:'X'|'O', line} for a win, {player:'draw'} for a full board, else null. */
export function result(b) {
  for (const l of LINES) if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) return { player: b[l[0]], line: l };
  return b.every(Boolean) ? { player: 'draw' } : null;
}
const empties = (b) => b.reduce((a, v, i) => (v ? a : [...a, i]), []);

function minimax(b, turn, ai, human, depth) {
  const r = result(b);
  if (r) return r.player === ai ? 10 - depth : r.player === human ? depth - 10 : 0;
  const scores = empties(b).map((i) => {
    const c = b.slice(); c[i] = turn;
    return minimax(c, turn === ai ? human : ai, ai, human, depth + 1);
  });
  return turn === ai ? Math.max(...scores) : Math.min(...scores);
}

/** level: 'easy' (random) | 'medium' (win, block, else random) | 'hard' (perfect play). */
export function aiMove(b, ai, human, level, rng = Math.random) {
  const free = empties(b);
  if (!free.length) return -1;
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  if (level === 'easy') return pick(free);
  const tryWin = (p) => free.find((i) => { const c = b.slice(); c[i] = p; return result(c)?.player === p; });
  if (level === 'medium') {
    const w = tryWin(ai); if (w !== undefined) return w;
    const bl = tryWin(human); if (bl !== undefined) return bl;
    return pick(free);
  }
  let best = -Infinity, bestMoves = [];
  for (const i of free) {
    const c = b.slice(); c[i] = ai;
    const s = minimax(c, human, ai, human, 1);
    if (s > best) { best = s; bestMoves = [i]; } else if (s === best) bestMoves.push(i);
  }
  return pick(bestMoves);
}
