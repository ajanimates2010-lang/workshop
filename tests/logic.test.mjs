import test from 'node:test';
import assert from 'node:assert/strict';
import * as snake from '../src/games/logic/snake.js';
import * as g from '../src/games/logic/g2048.js';
import * as ttt from '../src/games/logic/tictactoe.js';
import * as ms from '../src/games/logic/minesweeper.js';
import * as mem from '../src/games/logic/memory.js';
import * as bo from '../src/games/logic/breakout.js';
import * as c4 from '../src/games/logic/connectFour.js';
import * as sudoku from '../src/games/logic/sudoku.js';

// Deterministic RNG
const seeded = (seed = 1) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

test('snake: moves, grows on food, dies on wall and on self', () => {
  const s = snake.createSnake({ w: 10, h: 10 }, seeded());
  s.food = { x: 6, y: 5 };
  snake.step(s, seeded()); assert.equal(s.snake[0].x, 6); assert.equal(s.snake.length, 4); assert.equal(s.score, 10);
  snake.turn(s, 'left'); snake.step(s, seeded());      // reversal ignored: still moving right
  assert.equal(s.snake[0].x, 7);
  const w = snake.createSnake({ w: 5, h: 5 }, seeded());
  for (let i = 0; i < 10; i++) snake.step(w, seeded());
  assert.equal(w.status, 'over');
  const c = snake.createSnake({ w: 10, h: 10 }, seeded());
  c.snake = [{x:5,y:5},{x:5,y:6},{x:4,y:6},{x:4,y:5},{x:4,y:4},{x:5,y:4},{x:6,y:4}]; c.dir = 'up'; c.food = {x:0,y:0};
  // head moving up (5,5)->(5,4) hits a body segment that is NOT the tail
  snake.step(c, seeded()); assert.equal(c.status, 'over');
});
test('snake: moving into the vacating tail cell is legal', () => {
  const s = snake.createSnake({ w: 10, h: 10 }, seeded());
  s.snake = [{x:5,y:5},{x:6,y:5},{x:6,y:4},{x:5,y:4}]; s.dir = 'up'; s.food = {x:0,y:0};
  snake.turn(s, 'left'); // head (5,5) -> would be (4,5): free; use a loop: go 'up' into tail (5,4)
  s.queue = []; s.dir = 'up';
  snake.step(s, seeded()); assert.equal(s.status, 'playing');
});
test('snake: reversal blocked and queue capped', () => {
  const s = snake.createSnake({}, seeded());
  snake.turn(s, 'left'); assert.equal(s.queue.length, 0);
  snake.turn(s, 'up'); snake.turn(s, 'left'); snake.turn(s, 'down'); assert.equal(s.queue.length, 2);
});

test('2048: slideRow merges correctly', () => {
  assert.deepEqual(g.slideRow([2,2,2,2]).row, [4,4,0,0]);
  assert.deepEqual(g.slideRow([2,2,2,0]).row, [4,2,0,0]);
  assert.deepEqual(g.slideRow([4,0,4,8]).row, [8,8,0,0]);
  assert.equal(g.slideRow([2,2,4,4]).gained, 12);
  assert.deepEqual(g.slideRow([2,4,2,4]).row, [2,4,2,4]);
});
test('2048: all four directions, score, no-op, game over, win', () => {
  const base = { grid: [[2,2,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]], score: 0, won: false, over: false };
  const left = g.move(base, 'left', seeded()); assert.equal(left.grid[0][0], 4); assert.equal(left.score, 4);
  const right = g.move(base, 'right', seeded()); assert.equal(right.grid[0][3], 4);
  const col = { ...base, grid: [[2,0,0,0],[2,0,0,0],[0,0,0,0],[0,0,0,0]] };
  assert.equal(g.move(col, 'up', seeded()).grid[0][0], 4);
  assert.equal(g.move(col, 'down', seeded()).grid[3][0], 4);
  const stuck = { ...base, grid: [[2,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]] };
  assert.equal(g.move(stuck, 'left', seeded()), stuck, 'no-op move returns same state (no tile spawned)');
  const dead = { grid: [[2,4,2,4],[4,2,4,2],[2,4,2,4],[4,2,4,2]], score: 0, won: false, over: false };
  assert.equal(g.canMove(dead.grid), false);
  const nearWin = { ...base, grid: [[1024,1024,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]] };
  assert.equal(g.move(nearWin, 'left', seeded()).won, true);
  const ng = g.newGame(seeded()); assert.equal(ng.grid.flat().filter(Boolean).length, 2);
});

test('tictactoe: result detection', () => {
  assert.equal(ttt.result(['X','X','X',null,null,null,null,null,null]).player, 'X');
  assert.equal(ttt.result(['O',null,null,null,'O',null,null,null,'O']).player, 'O');
  assert.equal(ttt.result(['X','O','X','X','O','O','O','X','X']).player, 'draw');
  assert.equal(ttt.result(Array(9).fill(null)), null);
});
test('tictactoe: medium takes wins and blocks', () => {
  assert.equal(ttt.aiMove(['O','O',null,'X','X',null,null,null,null], 'O', 'X', 'medium', seeded()), 2);
  assert.equal(ttt.aiMove(['X','X',null,'O',null,null,null,null,null], 'O', 'X', 'medium', seeded()), 2);
});
test('tictactoe: hard AI never loses (exhaustive, AI as O and as X)', () => {
  let games = 0;
  const explore = (b, turn, ai, human) => {
    const r = ttt.result(b);
    if (r) { games++; assert.notEqual(r.player, human, 'AI lost a game'); return; }
    if (turn === ai) { const c = b.slice(); c[ttt.aiMove(b, ai, human, 'hard', seeded(7))] = ai; explore(c, human, ai, human); }
    else b.forEach((v, i) => { if (!v) { const c = b.slice(); c[i] = human; explore(c, ai, ai, human); } });
  };
  explore(Array(9).fill(null), 'X', 'O', 'X');
  explore(Array(9).fill(null), 'X', 'X', 'O');
  assert.ok(games > 100);
});

test('minesweeper: first click is safe, mine count exact, adjacency right', () => {
  for (let seed = 1; seed <= 50; seed++) {
    let b = ms.createBoard(ms.LEVELS.hard);
    b = ms.reveal(b, 100, seeded(seed));
    assert.equal(b.cells[100].mine, false);
    assert.equal(b.cells.filter((c) => c.mine).length, 40);
    b.cells.forEach((c, i) => assert.equal(c.adj, ms.neighbors(b, i).filter((n) => b.cells[n].mine).length));
    assert.notEqual(b.status, 'lost');
  }
});
test('minesweeper: flags, win by revealing all safe cells, loss on mine', () => {
  let b = ms.createBoard({ rows: 3, cols: 3, mines: 1 });
  b = ms.reveal(b, 0, seeded(3));
  const mineIdx = b.cells.findIndex((c) => c.mine);
  const f = ms.toggleFlag(b, mineIdx); assert.equal(f.flags, 1); assert.equal(ms.reveal(f, mineIdx, seeded()), f, 'flagged cell cannot be revealed');
  assert.equal(ms.toggleFlag(f, mineIdx).flags, 0);
  let w = b;
  b.cells.forEach((c, i) => { if (!c.mine) w = ms.reveal(w, i, seeded()); });
  assert.equal(w.status, 'won');
  const lost = ms.reveal(b, mineIdx, seeded()); assert.equal(lost.status, 'lost'); assert.equal(lost.exploded, mineIdx);
  assert.equal(ms.reveal(lost, 1, seeded()), lost, 'no moves after loss');
});
test('minesweeper: zero-adjacency flood fill opens area, never reveals mines', () => {
  let b = ms.createBoard({ rows: 8, cols: 8, mines: 1 });
  b = ms.reveal(b, 0, seeded(5));
  assert.ok(b.revealedCount > 10);
  assert.equal(b.cells.some((c) => c.revealed && c.mine), false);
});
test('minesweeper: chord reveals neighbours only when flags match', () => {
  let b = ms.createBoard({ rows: 3, cols: 3, mines: 1 });
  b.cells[0].mine = true; b.cells[1].adj = 1; b.cells[1].revealed = true; b.revealedCount = 1; b.status = 'playing';
  [0,1,2,3,4,5,6,7,8].forEach((i) => { if (i) b.cells[i].adj = ms.neighbors(b, i).filter((n) => b.cells[n].mine).length; });
  assert.equal(ms.chord(b, 1, seeded()), b, 'no flag -> unchanged');
  const flagged = ms.toggleFlag(b, 0);
  assert.ok(ms.chord(flagged, 1, seeded()).revealedCount > 1);
});

test('memory: match, mismatch, resolve, win', () => {
  let s = mem.createMemory(2, seeded(2));
  const sym = s.cards.map((c) => c.symbol);
  const a = 0, same = sym.findIndex((v, i) => i > 0 && v === sym[0]), diff = sym.findIndex((v) => v !== sym[0]);
  s = mem.flip(s, a); s = mem.flip(s, diff);
  assert.equal(mem.isMismatch(s), true); assert.equal(s.moves, 1);
  assert.equal(mem.flip(s, same), s, 'third flip blocked while mismatch showing');
  s = mem.resolveMismatch(s); assert.equal(s.flipped.length, 0);
  s = mem.flip(s, a); s = mem.flip(s, same); assert.equal(s.matches, 1); assert.equal(s.cards[a].matched, true);
  assert.equal(mem.flip(s, a), s, 'matched card cannot be flipped');
  const rest = s.cards.map((c, i) => i).filter((i) => !s.cards[i].matched);
  s = mem.flip(s, rest[0]); s = mem.flip(s, rest[1]);
  assert.equal(s.status, 'won'); assert.equal(s.moves, 3);
});
test('memory: deck has exactly 2 of each symbol', () => {
  const s = mem.createMemory(12, seeded(9));
  const counts = {}; s.cards.forEach((c) => { counts[c.symbol] = (counts[c.symbol] || 0) + 1; });
  assert.equal(Object.keys(counts).length, 12); assert.ok(Object.values(counts).every((n) => n === 2));
});

test('breakout: launch, wall/paddle bounce, brick break, life loss, game over, win', () => {
  const s = bo.createBreakout('medium');
  assert.equal(s.bricks.length, 50);
  bo.launch(s, seeded()); assert.equal(s.status, 'playing'); assert.ok(s.ball.vy < 0);
  let broke = false;
  for (let i = 0; i < 600 && !broke; i++) { bo.movePaddleTo(s, s.ball.x); if (bo.step(s, 1 / 60).includes('brick')) broke = true; }
  assert.ok(broke, 'ball breaks a brick'); assert.ok(s.score > 0);
  const lose = bo.createBreakout('easy');
  lose.paddle.x = 0; bo.launch(lose, () => 0.5);
  lose.ball.vx = 0; lose.ball.vy = 300; lose.ball.x = 400; lose.ball.y = 300;
  let lost = false; for (let i = 0; i < 120 && !lost; i++) lost = bo.step(lose, 1 / 60).includes('life');
  assert.ok(lost); assert.equal(lose.lives, 2); assert.equal(lose.status, 'ready'); assert.equal(lose.ball.stuck, true);
  lose.lives = 1; lose.status = 'playing'; lose.ball.stuck = false; lose.ball.vx = 0; lose.ball.vy = 300; lose.ball.x = 400; lose.ball.y = 300;
  let ev = []; for (let i = 0; i < 120 && !ev.includes('lose'); i++) ev = bo.step(lose, 1 / 60);
  assert.equal(lose.status, 'over');
  const win = bo.createBreakout('easy'); win.bricks.forEach((b, i) => { if (i) b.alive = false; });
  const br = win.bricks[0]; bo.launch(win, seeded());
  win.ball.x = br.x + br.w / 2; win.ball.y = br.y + br.h + 8; win.ball.vx = 0; win.ball.vy = -300;
  let evs = []; for (let i = 0; i < 30 && win.status !== 'won'; i++) evs = bo.step(win, 1 / 60);
  assert.equal(win.status, 'won');
});
test('breakout: paddle clamps to the field and fast balls do not tunnel through bricks', () => {
  const s = bo.createBreakout('hard');
  bo.movePaddleTo(s, -500); assert.equal(s.paddle.x, 0);
  bo.movePaddleTo(s, 5000); assert.equal(s.paddle.x, bo.W - s.paddle.w);
  const t = bo.createBreakout('hard'); const row = t.bricks[0];
  bo.launch(t, seeded()); t.ball.x = row.x + 5; t.ball.y = row.y + row.h + 40; t.ball.vx = 0; t.ball.vy = -900;
  let hit = false; for (let i = 0; i < 20 && !hit; i++) hit = bo.step(t, 1 / 30).includes('brick');
  assert.ok(hit);
});

test('connect four: discs fall, full columns reject moves, and horizontal/diagonal wins resolve', () => {
  let board = c4.createBoard();
  for (const column of [0, 1, 2]) board = c4.dropDisc(board, column, 'R').board;
  const win = c4.dropDisc(board, 3, 'R');
  assert.deepEqual(c4.result(win.board), { player: 'R', line: [35, 36, 37, 38] });
  assert.equal(c4.dropDisc(win.board, 3, 'Y'), null, 'no moves after a win');
  let full = c4.createBoard();
  for (let i = 0; i < 6; i++) full = c4.dropDisc(full, 2, i % 2 ? 'Y' : 'R').board;
  assert.equal(c4.dropDisc(full, 2, 'R'), null);
  let diagonal = c4.createBoard();
  for (const [column, player] of [[0, 'R'], [1, 'Y'], [1, 'R'], [2, 'Y'], [2, 'Y'], [2, 'R'], [3, 'Y'], [3, 'Y'], [3, 'Y']]) diagonal = c4.dropDisc(diagonal, column, player).board;
  diagonal = c4.dropDisc(diagonal, 3, 'R').board;
  assert.equal(c4.result(diagonal).player, 'R');
  assert.equal(c4.legalColumns(full).includes(2), false);
});

test('connect four: computer wins when possible and blocks an immediate human win', () => {
  let board = c4.createBoard();
  for (const column of [0, 1, 2]) board = c4.dropDisc(board, column, 'Y').board;
  assert.equal(c4.aiMove(board, 'Y', 'R', 'hard', seeded(3)), 3);
  let threat = c4.createBoard();
  for (const column of [0, 1, 2]) threat = c4.dropDisc(threat, column, 'R').board;
  assert.equal(c4.aiMove(threat, 'Y', 'R', 'medium', seeded(3)), 3);
  assert.ok(c4.legalColumns(threat).includes(c4.aiMove(threat, 'Y', 'R', 'hard', seeded(4))));
});

test('sudoku: generated puzzles have valid unique solutions at every difficulty', () => {
  for (const [index, difficulty] of ['easy', 'medium', 'hard'].entries()) {
    let seed = index + 4; const rng = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const puzzle = sudoku.generateSudoku(difficulty, rng);
    assert.equal(puzzle.removed, sudoku.difficultyEmpties(difficulty));
    assert.equal(sudoku.countSolutions(puzzle.puzzle, 2), 1);
    assert.equal(sudoku.conflicts(puzzle.solution).size, 0);
    assert.equal(sudoku.isSolved(puzzle.solution, puzzle.solution), true);
    assert.equal(sudoku.isSolved(puzzle.puzzle, puzzle.solution), false);
    assert.ok(puzzle.puzzle.every((digit, cell) => digit === 0 || digit === puzzle.solution[cell]));
  }
});

test('sudoku: duplicate entries are highlighted across rows, columns, and boxes', () => {
  const board = Array(81).fill(0);
  board[0] = 4; board[1] = 4; board[9] = 4;
  const errors = sudoku.conflicts(board);
  assert.ok(errors.has(0) && errors.has(1) && errors.has(9));
  assert.equal(sudoku.conflicts(Array(81).fill(0)).size, 0);
});
