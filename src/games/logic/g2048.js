// Pure 2048 logic. All functions return new state objects.
const SIZE = 4;
const transpose = (g) => g[0].map((_, c) => g.map((r) => r[c]));

export function slideRow(row) {
  const t = row.filter(Boolean);
  const out = [];
  let gained = 0;
  for (let i = 0; i < t.length; i++) {
    if (t[i] === t[i + 1]) { out.push(t[i] * 2); gained += t[i] * 2; i++; } else out.push(t[i]);
  }
  while (out.length < row.length) out.push(0);
  return { row: out, gained };
}

const toLines = (g, dir) => {
  let L = dir === 'up' || dir === 'down' ? transpose(g) : g.map((r) => r.slice());
  if (dir === 'right' || dir === 'down') L = L.map((r) => r.slice().reverse());
  return L;
};
const fromLines = (L, dir) => {
  if (dir === 'right' || dir === 'down') L = L.map((r) => r.slice().reverse());
  return dir === 'up' || dir === 'down' ? transpose(L) : L;
};

export function addRandomTile(grid, rng = Math.random) {
  const empty = [];
  grid.forEach((r, y) => r.forEach((v, x) => { if (!v) empty.push([x, y]); }));
  if (!empty.length) return grid;
  const [x, y] = empty[Math.floor(rng() * empty.length)];
  const g = grid.map((r) => r.slice());
  g[y][x] = rng() < 0.9 ? 2 : 4;
  return g;
}

export function canMove(grid) {
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    if (!grid[y][x]) return true;
    if (x + 1 < SIZE && grid[y][x] === grid[y][x + 1]) return true;
    if (y + 1 < SIZE && grid[y][x] === grid[y + 1][x]) return true;
  }
  return false;
}

export function newGame(rng = Math.random) {
  let grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
  grid = addRandomTile(addRandomTile(grid, rng), rng);
  return { grid, score: 0, won: false, over: false, lastGain: 0 };
}

export function move(state, dir, rng = Math.random) {
  if (state.over) return state;
  let gained = 0;
  const lines = toLines(state.grid, dir).map((r) => { const o = slideRow(r); gained += o.gained; return o.row; });
  const grid = fromLines(lines, dir);
  const moved = grid.some((r, y) => r.some((v, x) => v !== state.grid[y][x]));
  if (!moved) return state;
  const next = addRandomTile(grid, rng);
  const reached = next.some((r) => r.includes(2048));
  return {
    grid: next, score: state.score + gained, lastGain: gained,
    won: state.won || reached, over: !canMove(next),
  };
}
