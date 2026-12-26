// Simple scripted players used by several test files.
import { press, release } from '../../src/engine/input.js';
const T = 32;

export function platformerBot(sim) {
  const s = sim.s, p = s.player, inp = sim.input;
  press(inp, 'right');
  const tile = (x, y) => { const c = Math.floor(x / T), r = Math.floor(y / T); return c < 0 || c >= s.cols ? '#' : r < 0 || r > 12 ? '.' : s.tiles[r][c]; };
  const front = p.x + p.w;
  let wall = false, other = false;
  for (let y = p.y + 2; y < p.y + p.h; y += 8) if (tile(front + 10, y) === '#') wall = true;
  if (p.onGround && !['#', '='].includes(tile(front + 4, p.y + p.h + 2))) other = true;
  for (let d = 0; d <= 36; d += 6) if (tile(front + d, 10 * T + 20) === '^') other = true;
  for (const e of s.enemies) if (e.alive && e.x - front > -8 && e.x - front < 64 && Math.abs(e.y - p.y) < 40) other = true;
  if (p.onGround && (wall || other)) { release(inp, 'a'); press(inp, 'a'); sim.startY = p.y; sim.full = other; }
  else if (p.onGround) release(inp, 'a');
  // a short hop is enough for a one-tile step; releasing early cuts the jump, like a human tapping the button
  else if (!sim.full && sim.startY - p.y > 56) release(inp, 'a');
}

export function runnerBot(sim) {
  const s = sim.s, g = s.cfg.gameplay, inp = sim.input;
  const ob = s.obstacles.filter((o) => o.x + o.w > 96).sort((a, b) => a.x - b.x)[0];
  release(inp, 'down'); release(inp, 'a');
  if (!ob) return;
  const dist = ob.x - (96 + 28), v = Math.sqrt(2 * 2400 * g.jumpHeight);
  if (ob.type === 'flyer') { if (dist < s.speed * 0.3) press(inp, 'down'); }
  else {
    const t1 = (v - Math.sqrt(v * v - 2 * 2400 * ob.h)) / 2400;
    if (dist <= s.speed * t1 + 6 && dist > -ob.w) press(inp, 'a');
  }
}
