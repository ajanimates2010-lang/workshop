// Pure Breakout logic in a fixed 480x360 logical space; state is mutated in place.
export const W = 480, H = 360;
export const LEVELS = {
  easy: { rows: 4, speed: 250 },
  medium: { rows: 5, speed: 310 },
  hard: { rows: 6, speed: 370 },
};
const PADDLE = { w: 80, h: 10, y: H - 26, speed: 440 };
const BALL_R = 6;

export function createBreakout(level = 'medium') {
  const cfg = LEVELS[level] || LEVELS.medium;
  const cols = 10, margin = 12, gap = 4, bh = 16;
  const bw = (W - margin * 2 - gap * (cols - 1)) / cols;
  const bricks = [];
  for (let r = 0; r < cfg.rows; r++) for (let c = 0; c < cols; c++) {
    bricks.push({ x: margin + c * (bw + gap), y: 40 + r * (bh + gap), w: bw, h: bh, row: r, alive: true });
  }
  const s = {
    level, speed: cfg.speed, lives: 3, score: 0, status: 'ready',
    paddle: { x: (W - PADDLE.w) / 2, y: PADDLE.y, w: PADDLE.w, h: PADDLE.h },
    ball: { x: W / 2, y: PADDLE.y - BALL_R - 1, vx: 0, vy: 0, r: BALL_R, stuck: true },
    bricks,
  };
  return s;
}

const clampPaddle = (s) => { s.paddle.x = Math.max(0, Math.min(W - s.paddle.w, s.paddle.x)); };

export function movePaddleTo(s, centerX) {
  s.paddle.x = centerX - s.paddle.w / 2; clampPaddle(s);
  if (s.ball.stuck) s.ball.x = s.paddle.x + s.paddle.w / 2;
}

export function launch(s, rng = Math.random) {
  if (s.status === 'over' || s.status === 'won' || !s.ball.stuck) return;
  const a = (-90 + (rng() * 40 - 20)) * (Math.PI / 180);
  s.ball.vx = Math.cos(a) * s.speed; s.ball.vy = Math.sin(a) * s.speed;
  s.ball.stuck = false; s.status = 'playing';
}

function hitBrick(s) {
  const b = s.ball;
  for (const br of s.bricks) {
    if (!br.alive) continue;
    const nx = Math.max(br.x, Math.min(b.x, br.x + br.w));
    const ny = Math.max(br.y, Math.min(b.y, br.y + br.h));
    const dx = b.x - nx, dy = b.y - ny;
    if (dx * dx + dy * dy > b.r * b.r) continue;
    br.alive = false;
    s.score += 10 + (s.level === 'hard' ? 5 : 0) + (5 - Math.min(br.row, 5)) * 2;
    // Bounce on the axis with the smaller penetration.
    const penX = Math.min(b.x + b.r - br.x, br.x + br.w - (b.x - b.r));
    const penY = Math.min(b.y + b.r - br.y, br.y + br.h - (b.y - b.r));
    if (penX < penY) b.vx = -b.vx; else b.vy = -b.vy;
    return true;
  }
  return false;
}

/** Advance by dt seconds. input: {dir: -1|0|1}. Returns events: array of 'wall'|'paddle'|'brick'|'life'|'win'|'lose'. */
export function step(s, dt, input = {}) {
  const ev = [];
  if (s.status === 'over' || s.status === 'won') return ev;
  dt = Math.min(dt, 1 / 30);
  if (input.dir) { s.paddle.x += input.dir * PADDLE.speed * dt; clampPaddle(s); if (s.ball.stuck) s.ball.x = s.paddle.x + s.paddle.w / 2; }
  if (s.ball.stuck) return ev;
  const b = s.ball;
  const n = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 3)); // substeps stop tunnelling
  for (let k = 0; k < n; k++) {
    b.x += (b.vx * dt) / n; b.y += (b.vy * dt) / n;
    if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); ev.push('wall'); }
    if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); ev.push('wall'); }
    if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); ev.push('wall'); }
    const p = s.paddle;
    if (b.vy > 0 && b.y + b.r >= p.y && b.y - b.r <= p.y + p.h && b.x >= p.x - b.r && b.x <= p.x + p.w + b.r) {
      const t = Math.max(-1, Math.min(1, (b.x - (p.x + p.w / 2)) / (p.w / 2)));
      const ang = (-90 + t * 60) * (Math.PI / 180);
      const sp = Math.hypot(b.vx, b.vy);
      b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp; b.y = p.y - b.r; ev.push('paddle');
    }
    if (hitBrick(s)) {
      ev.push('brick');
      if (s.bricks.every((x) => !x.alive)) { s.status = 'won'; ev.push('win'); return ev; }
    }
    if (b.y - b.r > H) {
      s.lives--; ev.push('life');
      if (s.lives <= 0) { s.status = 'over'; ev.push('lose'); } else {
        s.status = 'ready'; b.stuck = true; b.vx = b.vy = 0; b.x = s.paddle.x + s.paddle.w / 2; b.y = s.paddle.y - b.r - 1;
      }
      return ev;
    }
  }
  return ev;
}
