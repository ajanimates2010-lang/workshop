const SIZE = 9;
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const EMPTY_COUNTS = { easy: 30, medium: 38, hard: 45 };
const shuffle = (items, rng) => {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};

function completeGrid(rng) {
  const groups = shuffle([0, 1, 2], rng);
  const rows = groups.flatMap((group) => shuffle([0, 1, 2], rng).map((offset) => group * 3 + offset));
  const stacks = shuffle([0, 1, 2], rng);
  const cols = stacks.flatMap((stack) => shuffle([0, 1, 2], rng).map((offset) => stack * 3 + offset));
  const digits = shuffle(DIGITS, rng);
  const board = [];
  for (const row of rows) for (const col of cols) {
    const base = (row * 3 + Math.floor(row / 3) + col) % SIZE;
    board.push(digits[base]);
  }
  return board;
}

function candidates(board, index) {
  const row = Math.floor(index / SIZE), col = index % SIZE;
  const used = new Set();
  for (let i = 0; i < SIZE; i++) { used.add(board[row * SIZE + i]); used.add(board[i * SIZE + col]); }
  const top = Math.floor(row / 3) * 3, left = Math.floor(col / 3) * 3;
  for (let r = top; r < top + 3; r++) for (let c = left; c < left + 3; c++) used.add(board[r * SIZE + c]);
  return DIGITS.filter((digit) => !used.has(digit));
}

/** Count solutions up to `limit`; small limits let generation stop once a puzzle is ambiguous. */
export function countSolutions(input, limit = 2) {
  if (!Array.isArray(input) || input.length !== 81 || !Number.isInteger(limit) || limit < 1 ||
      Array.from(input).some((digit) => !Number.isInteger(digit) || digit < 0 || digit > 9) || conflicts(input).size) return 0;
  const board = input.slice();
  let count = 0;
  const visit = () => {
    if (count >= limit) return;
    let best = -1, bestValues = null;
    for (let index = 0; index < board.length; index++) if (board[index] === 0) {
      const options = candidates(board, index);
      if (!options.length) return;
      if (bestValues === null || options.length < bestValues.length) { best = index; bestValues = options; if (options.length === 1) break; }
    }
    if (best === -1) { count++; return; }
    for (const digit of bestValues) { board[best] = digit; visit(); board[best] = 0; if (count >= limit) return; }
  };
  visit();
  return count;
}

export function generateSudoku(difficulty = 'easy', rng = Math.random) {
  const solution = completeGrid(rng);
  const puzzle = solution.slice();
  const target = EMPTY_COUNTS[difficulty] ?? EMPTY_COUNTS.easy;
  let removed = 0;
  for (const index of shuffle(Array.from({ length: SIZE * SIZE }, (_, i) => i), rng)) {
    if (removed >= target) break;
    const previous = puzzle[index]; puzzle[index] = 0;
    if (countSolutions(puzzle, 2) === 1) removed++;
    else puzzle[index] = previous;
  }
  return { puzzle, solution, difficulty, removed };
}

export function conflicts(board) {
  const bad = new Set();
  const checkGroup = (indexes) => {
    const seen = new Map();
    for (const index of indexes) {
      const value = board[index];
      if (!value) continue;
      if (seen.has(value)) { bad.add(index); bad.add(seen.get(value)); }
      else seen.set(value, index);
    }
  };
  for (let n = 0; n < SIZE; n++) {
    checkGroup(Array.from({ length: SIZE }, (_, i) => n * SIZE + i));
    checkGroup(Array.from({ length: SIZE }, (_, i) => i * SIZE + n));
  }
  for (let boxRow = 0; boxRow < 3; boxRow++) for (let boxCol = 0; boxCol < 3; boxCol++) {
    checkGroup(Array.from({ length: 9 }, (_, i) => (boxRow * 3 + Math.floor(i / 3)) * SIZE + boxCol * 3 + (i % 3)));
  }
  return bad;
}

/** Find entered digits that differ from the puzzle's unique solution. Empty cells are ignored. */
export function wrongEntries(board, solution) {
  const wrong = new Set();
  board.forEach((digit, index) => {
    if (digit !== 0 && digit !== solution[index]) wrong.add(index);
  });
  return wrong;
}

export const isSolved = (board, solution) => board.length === SIZE * SIZE && board.every((digit, index) => digit === solution[index]);
export const difficultyEmpties = (difficulty) => EMPTY_COUNTS[difficulty] ?? EMPTY_COUNTS.easy;
