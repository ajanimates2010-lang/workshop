// Pure Minesweeper logic; every action returns a new board.
export const LEVELS = {
  easy: { rows: 8, cols: 8, mines: 10 },
  medium: { rows: 12, cols: 12, mines: 24 },
  hard: { rows: 16, cols: 16, mines: 40 },
};

export function createBoard({ rows, cols, mines }) {
  return {
    rows, cols, mines, status: 'ready', revealedCount: 0, flags: 0, exploded: -1,
    cells: Array.from({ length: rows * cols }, () => ({ mine: false, adj: 0, revealed: false, flagged: false })),
  };
}

export function neighbors(b, i) {
  const x = i % b.cols, y = Math.floor(i / b.cols), out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < b.cols && ny < b.rows) out.push(ny * b.cols + nx);
  }
  return out;
}

const clone = (b) => ({ ...b, cells: b.cells.map((c) => ({ ...c })) });

function placeMines(b, safe, rng) {
  // Keep the first click and its neighbours mine-free when the board has room, so the first click opens an area.
  let excluded = new Set([safe, ...neighbors(b, safe)]);
  if (b.cells.length - excluded.size < b.mines) excluded = new Set([safe]);
  const pool = [];
  for (let i = 0; i < b.cells.length; i++) if (!excluded.has(i)) pool.push(i);
  for (let k = 0; k < b.mines; k++) {
    const j = k + Math.floor(rng() * (pool.length - k));
    [pool[k], pool[j]] = [pool[j], pool[k]];
    b.cells[pool[k]].mine = true;
  }
  b.cells.forEach((c, i) => { c.adj = neighbors(b, i).filter((n) => b.cells[n].mine).length; });
  b.status = 'playing';
}

function floodReveal(b, start) {
  const stack = [start];
  while (stack.length) {
    const i = stack.pop(), c = b.cells[i];
    if (c.revealed || c.flagged) continue;
    c.revealed = true; b.revealedCount++;
    if (c.adj === 0) neighbors(b, i).forEach((n) => { if (!b.cells[n].revealed) stack.push(n); });
  }
}

export function reveal(board, i, rng = Math.random) {
  if (board.status === 'won' || board.status === 'lost') return board;
  const cur = board.cells[i];
  if (cur.flagged || cur.revealed) return board;
  const b = clone(board);
  if (b.status === 'ready') placeMines(b, i, rng);
  const c = b.cells[i];
  if (c.mine) {
    b.status = 'lost'; b.exploded = i;
    b.cells.forEach((x) => { if (x.mine && !x.flagged) x.revealed = true; });
    return b;
  }
  floodReveal(b, i);
  if (b.revealedCount === b.cells.length - b.mines) b.status = 'won';
  return b;
}

export function toggleFlag(board, i) {
  if (board.status === 'won' || board.status === 'lost') return board;
  if (board.cells[i].revealed) return board;
  const b = clone(board);
  const c = b.cells[i];
  c.flagged = !c.flagged;
  b.flags += c.flagged ? 1 : -1;
  return b;
}

/** Reveal all unflagged neighbours of a satisfied number. */
export function chord(board, i, rng = Math.random) {
  const c = board.cells[i];
  if (!c.revealed || c.adj === 0 || board.status !== 'playing') return board;
  const ns = neighbors(board, i);
  if (ns.filter((n) => board.cells[n].flagged).length !== c.adj) return board;
  let b = board;
  for (const n of ns) if (!b.cells[n].flagged && !b.cells[n].revealed) b = reveal(b, n, rng);
  return b;
}
