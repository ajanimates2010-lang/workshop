// Pure Snake logic. State is mutated in place for speed (the UI draws it on a canvas).
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };

export function placeFood(s, rng = Math.random) {
  const taken = new Set(s.snake.map((p) => p.y * s.w + p.x));
  const free = [];
  for (let i = 0; i < s.w * s.h; i++) if (!taken.has(i)) free.push(i);
  if (!free.length) return null;
  const i = free[Math.floor(rng() * free.length)];
  return { x: i % s.w, y: Math.floor(i / s.w) };
}

export function createSnake({ w = 20, h = 20 } = {}, rng = Math.random) {
  const cx = Math.floor(w / 2), cy = Math.floor(h / 2);
  const s = {
    w, h, dir: 'right', queue: [], score: 0, status: 'playing', ate: false,
    snake: [{ x: cx, y: cy }, { x: cx - 1, y: cy }, { x: cx - 2, y: cy }],
    food: null,
  };
  s.food = placeFood(s, rng);
  return s;
}

/** Queue a turn. Ignores reversals and repeats; keeps at most 2 queued turns. */
export function turn(s, dir) {
  if (!DIRS[dir]) return;
  const last = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
  if (dir === last || dir === OPP[last]) return;
  if (s.queue.length < 2) s.queue.push(dir);
}

export function step(s, rng = Math.random) {
  if (s.status !== 'playing') return s;
  s.ate = false;
  if (s.queue.length) s.dir = s.queue.shift();
  const [dx, dy] = DIRS[s.dir];
  const head = { x: s.snake[0].x + dx, y: s.snake[0].y + dy };
  if (head.x < 0 || head.y < 0 || head.x >= s.w || head.y >= s.h) { s.status = 'over'; return s; }
  const eating = s.food && head.x === s.food.x && head.y === s.food.y;
  // The tail cell is vacated this step unless we are eating, so it is a legal target.
  const body = eating ? s.snake : s.snake.slice(0, -1);
  if (body.some((p) => p.x === head.x && p.y === head.y)) { s.status = 'over'; return s; }
  s.snake.unshift(head);
  if (eating) {
    s.score += 10; s.ate = true;
    s.food = placeFood(s, rng);
    if (!s.food) s.status = 'won';
  } else s.snake.pop();
  return s;
}
