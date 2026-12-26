export const ROWS = 6;
export const COLS = 7;
const ORDER = [3, 2, 4, 1, 5, 0, 6];

export const createBoard = () => Array(ROWS * COLS).fill(null);
export const legalColumns = (board) => ORDER.filter((column) => !board[column]);

export function dropDisc(board, column, player) {
  if (!Array.isArray(board) || board.length !== ROWS * COLS || !Number.isInteger(column) || column < 0 || column >= COLS || !['R', 'Y'].includes(player)) return null;
  if (result(board)) return null;
  for (let row = ROWS - 1; row >= 0; row--) {
    const index = row * COLS + column;
    if (board[index] === null) {
      const next = board.slice(); next[index] = player;
      return { board: next, index, row, column };
    }
  }
  return null;
}

/** Return the first four-disc line, a draw, or null while the game is active. */
export function result(board) {
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
    const start = row * COLS + col, player = board[start];
    if (!player) continue;
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const cells = [0, 1, 2, 3].map((step) => [(row + step * dr), (col + step * dc)]);
      if (cells.every(([r, c]) => r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r * COLS + c] === player)) {
        return { player, line: cells.map(([r, c]) => r * COLS + c) };
      }
    }
  }
  return board.every(Boolean) ? { player: 'draw', line: [] } : null;
}

const windows = [];
for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const line = [0, 1, 2, 3].map((step) => [row + step * dr, col + step * dc]);
    if (line.every(([r, c]) => r >= 0 && r < ROWS && c >= 0 && c < COLS)) windows.push(line.map(([r, c]) => r * COLS + c));
  }
}

function evaluate(board, ai, human) {
  const terminal = result(board);
  if (terminal) return terminal.player === ai ? 100000 : terminal.player === human ? -100000 : 0;
  let score = 0;
  for (const column of [2, 3, 4]) for (let row = 0; row < ROWS; row++) if (board[row * COLS + column] === ai) score += column === 3 ? 4 : 2;
  for (const line of windows) {
    const cells = line.map((index) => board[index]);
    const ours = cells.filter((cell) => cell === ai).length;
    const theirs = cells.filter((cell) => cell === human).length;
    const empty = 4 - ours - theirs;
    if (theirs === 0) score += ours === 3 && empty === 1 ? 35 : ours === 2 && empty === 2 ? 5 : ours === 1 && empty === 3 ? 1 : 0;
    if (ours === 0) score -= theirs === 3 && empty === 1 ? 48 : theirs === 2 && empty === 2 ? 6 : 0;
  }
  return score;
}

function minimax(board, turn, ai, human, depth, alpha, beta) {
  const end = result(board);
  if (end || depth === 0) return evaluate(board, ai, human);
  const moves = legalColumns(board);
  if (turn === ai) {
    let best = -Infinity;
    for (const column of moves) {
      const next = dropDisc(board, column, turn).board;
      best = Math.max(best, minimax(next, human, ai, human, depth - 1, alpha, beta));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const column of moves) {
    const next = dropDisc(board, column, turn).board;
    best = Math.min(best, minimax(next, ai, ai, human, depth - 1, alpha, beta));
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

/** Difficulty: easy is random, medium wins/blocks immediate threats, hard searches four plies. */
export function aiMove(board, ai = 'Y', human = 'R', difficulty = 'medium', rng = Math.random) {
  const legal = legalColumns(board);
  if (!legal.length || result(board)) return -1;
  const winning = legal.find((column) => result(dropDisc(board, column, ai).board)?.player === ai);
  if (winning !== undefined) return winning;
  const blocking = legal.find((column) => result(dropDisc(board, column, human).board)?.player === human);
  if (blocking !== undefined && difficulty !== 'easy') return blocking;
  if (difficulty === 'easy') return legal[Math.floor(rng() * legal.length)];
  if (difficulty === 'medium') {
    const candidates = legal.filter((column) => ![0, 6].includes(column));
    const pool = candidates.length ? candidates : legal;
    return pool[Math.floor(rng() * pool.length)];
  }
  let best = -Infinity, choices = [];
  for (const column of legal) {
    const score = minimax(dropDisc(board, column, ai).board, human, ai, human, 4, -Infinity, Infinity);
    if (score > best) { best = score; choices = [column]; } else if (score === best) choices.push(column);
  }
  return choices[Math.floor(rng() * choices.length)];
}
