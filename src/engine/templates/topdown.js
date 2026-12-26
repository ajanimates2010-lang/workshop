import { clamp, overlap, mulberry32, W, H, TILE as T } from '../util.js';
import { drawBackground, drawCharacter, shade } from '../draw.js';

const COLS = 20, ROWS = 13, PS = 20;

const DUNGEON = [
  '####################',
  '#P.....#......#T...#',
  '#..........E..#....#',
  '#......#......#....#',
  '#......#......##D###',
  '#...E..#......#....#',
  '#......#......#..K.#',
  '#..K...#...........#',
  '#......#....E.#....#',
  '#........E....#....#',
  '#......#......#...E#',
  '#K.....#..E...#....#',
  '####################',
];

// Seeded perfect maze. The treasure sits in the farthest dead end; the door blocks that dead end's only opening,
// so every key and the start are always reachable without passing the door.
export function makeMaze(seed) {
  const rng = mulberry32(seed);
  const cw = 9, ch = 6;
  const g = Array.from({ length: ROWS }, () => Array(COLS).fill('#'));
  const seen = Array.from({ length: ch }, () => Array(cw).fill(false));
  const cellRC = (cx, cy) => [cy * 2 + 1, cx * 2 + 1];
  const stack = [[0, 0]]; seen[0][0] = true;
  { const [r, c] = cellRC(0, 0); g[r][c] = '.'; }
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [cx + dx, cy + dy, dx, dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < cw && y < ch && !seen[y][x]);
    if (!nb.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = nb[Math.floor(rng() * nb.length)];
    const [r, c] = cellRC(cx, cy);
    g[r + dy][c + dx] = '.';
    const [r2, c2] = cellRC(nx, ny); g[r2][c2] = '.';
    seen[ny][nx] = true; stack.push([nx, ny]);
  }
  // BFS distances over cells
  const open = (cx, cy, dx, dy) => { const [r, c] = cellRC(cx, cy); return g[r + dy][c + dx] === '.'; };
  const dist = Array.from({ length: ch }, () => Array(cw).fill(-1)); dist[0][0] = 0;
  const q = [[0, 0]];
  while (q.length) {
    const [cx, cy] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cx + dx, y = cy + dy;
      if (x >= 0 && y >= 0 && x < cw && y < ch && dist[y][x] < 0 && open(cx, cy, dx, dy)) { dist[y][x] = dist[cy][cx] + 1; q.push([x, y]); }
    }
  }
  const cells = [];
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < cw && y + dy < ch && open(x, y, dx, dy)).length;
    cells.push({ x, y, d: dist[y][x], dead: n === 1 });
  }
  const treasure = cells.filter((c) => c.dead && c.d > 0).sort((a, b) => b.d - a.d)[0];
  const [tr, tc] = cellRC(treasure.x, treasure.y);
  g[tr][tc] = 'T';
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g[tr + dy][tc + dx] === '.') g[tr + dy][tc + dx] = 'D';
  const rest = cells.filter((c) => c !== treasure && c.d > 0);
  const pick = (n, pool) => { const out = []; for (let i = 0; i < n && pool.length; i++) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]); return out; };
  for (const k of pick(3, rest.slice())) { const [r, c] = cellRC(k.x, k.y); g[r][c] = 'K'; rest.splice(rest.indexOf(k), 1); }
  for (const e of pick(6, rest.filter((c) => c.d >= 6 && Math.hypot(c.x, c.y) >= 3))) { const [r, c] = cellRC(e.x, e.y); g[r][c] = 'E'; }
  const [pr, pc] = cellRC(0, 0); g[pr][pc] = 'P';
  return g.map((r) => r.join(''));
}

export const mapRows = (g) => (g.map === 'maze' ? makeMaze(g.mazeSeed) : DUNGEON);

const isSolid = (s, c, r) => {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return true;
  const t = s.tiles[r][c];
  return t === '#' || (t === 'D' && !s.doorOpen);
};
function blocked(s, x, y, w, h) {
  for (let r = Math.floor(y / T); r <= Math.floor((y + h - 0.01) / T); r++)
    for (let c = Math.floor(x / T); c <= Math.floor((x + w - 0.01) / T); c++) if (isSolid(s, c, r)) return true;
  return false;
}
function move(s, o, dx, dy) {
  let hit = false;
  if (dx) { o.x += dx; if (blocked(s, o.x, o.y, o.w, o.h)) { o.x -= dx; hit = true; } }
  if (dy) { o.y += dy; if (blocked(s, o.x, o.y, o.w, o.h)) { o.y -= dy; hit = true; } }
  return hit;
}

export default {
  id: 'topdown',
  name: 'Top-Down Adventure',
  description: 'Find the keys, open the door, dodge the guards and grab the treasure.',
  difficulty: 'Exploration',
  controls: [['Move', '← → ↑ ↓ or WASD'], ['Goal', 'Collect keys, open the door, reach the treasure'], ['Pause', 'P or Esc']],
  touch: [{ action: 'left', label: '◀', aria: 'Move left' }, { action: 'up', label: '▲', aria: 'Move up' }, { action: 'down', label: '▼', aria: 'Move down' }, { action: 'right', label: '▶', aria: 'Move right' }],
  defaultBackground: { type: 'solid', color1: '#1c1917', color2: '#44403c' },
  defaultColors: { solid: '#57534e', accent: '#fbbf24', danger: '#ef4444' },
  defaults: { map: 'dungeon', mazeSeed: 7, moveSpeed: 130, health: 5, keysNeeded: 3, enemyCount: 4, enemyBehavior: 'patrol', enemySpeed: 60, timeLimit: 0 },
  schema: [
    { path: 'gameplay.map', label: 'Map', type: 'select', section: 'Gameplay', options: [{ value: 'dungeon', label: 'Dungeon (hand-made)' }, { value: 'maze', label: 'Maze (generated)' }] },
    { path: 'gameplay.mazeSeed', label: 'Maze number', type: 'range', section: 'Gameplay', min: 1, max: 999, step: 1, when: (c) => c.gameplay.map === 'maze', help: 'Each number makes a different, always-solvable maze.' },
    { path: 'gameplay.moveSpeed', label: 'Move speed', type: 'range', section: 'Gameplay', min: 80, max: 220, step: 10, unit: 'px/s' },
    { path: 'gameplay.health', label: 'Health', type: 'range', section: 'Gameplay', min: 1, max: 10, step: 1, unit: 'hearts' },
    { path: 'gameplay.keysNeeded', label: 'Keys needed for the door', type: 'range', section: 'Gameplay', min: 1, max: 3, step: 1 },
    { path: 'gameplay.enemyCount', label: 'Enemies', type: 'range', section: 'Gameplay', min: 0, max: 6, step: 1 },
    { path: 'gameplay.enemyBehavior', label: 'Enemy behaviour', type: 'select', section: 'Gameplay', options: [{ value: 'patrol', label: 'Patrol' }, { value: 'chase', label: 'Chase when close' }], when: (c) => c.gameplay.enemyCount > 0 },
    { path: 'gameplay.enemySpeed', label: 'Enemy speed', type: 'range', section: 'Gameplay', min: 20, max: 120, step: 5, unit: 'px/s', when: (c) => c.gameplay.enemyCount > 0, help: 'Chasers are never faster than 85% of your speed.' },
    { path: 'gameplay.timeLimit', label: 'Time limit', type: 'range', section: 'Gameplay', min: 0, max: 300, step: 15, unit: 's', help: '0 = no limit.' },
  ],

  init(cfg) {
    const g = cfg.gameplay;
    const rows = mapRows(g);
    const s = {
      cfg, tiles: rows.map((r) => r.split('')), keys: [], enemies: [], door: null, treasure: null, doorOpen: false,
      keysHeld: 0, health: g.health, invuln: 0, t: 0, status: 'playing', reason: '', score: 0, sfx: [], facing: 1, msg: '', msgT: 0,
    };
    const spawns = [];
    let start = { c: 1, r: 1 };
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const ch = s.tiles[r][c];
      if (ch === 'K') { s.keys.push({ c, r, got: false }); s.tiles[r][c] = '.'; }
      else if (ch === 'E') { spawns.push({ c, r }); s.tiles[r][c] = '.'; }
      else if (ch === 'P') { start = { c, r }; s.tiles[r][c] = '.'; }
      else if (ch === 'T') { s.treasure = { c, r }; s.tiles[r][c] = '.'; }
      else if (ch === 'D') { s.door = { c, r }; }
    }
    s.keysNeeded = Math.min(g.keysNeeded, s.keys.length);
    s.player = { x: start.c * T + (T - PS) / 2, y: start.r * T + (T - PS) / 2, w: PS, h: PS };
    spawns.slice(0, g.enemyCount).forEach((sp, i) => {
      const e = { x: sp.c * T + (T - PS) / 2, y: sp.r * T + (T - PS) / 2, w: PS, h: PS, dx: 1, dy: 0 };
      // patrol along the axis that has room; alternate preference for variety
      const horiz = !blocked(s, e.x + 4, e.y, e.w, e.h) || !blocked(s, e.x - 4, e.y, e.w, e.h);
      const vert = !blocked(s, e.x, e.y + 4, e.w, e.h) || !blocked(s, e.x, e.y - 4, e.w, e.h);
      if ((i % 2 === 1 && vert) || !horiz) { e.dx = 0; e.dy = 1; }
      s.enemies.push(e);
    });
    return s;
  },

  update(s, input, dt) {
    if (s.status !== 'playing') return;
    const g = s.cfg.gameplay, p = s.player;
    s.t += dt; s.invuln = Math.max(0, s.invuln - dt); s.msgT -= dt;
    let dx = (input.down.has('right') ? 1 : 0) - (input.down.has('left') ? 1 : 0);
    let dy = (input.down.has('down') ? 1 : 0) - (input.down.has('up') ? 1 : 0);
    if (dx) s.facing = dx;
    if (dx && dy) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }
    move(s, p, dx * g.moveSpeed * dt, 0);
    move(s, p, 0, dy * g.moveSpeed * dt);
    const pc = { x: p.x + p.w / 2, y: p.y + p.h / 2 };

    for (const k of s.keys) {
      if (!k.got && Math.abs(k.c * T + T / 2 - pc.x) < 14 && Math.abs(k.r * T + T / 2 - pc.y) < 14) {
        k.got = true; s.keysHeld++; s.score += 50; s.sfx.push('key');
        if (!s.doorOpen && s.keysHeld >= s.keysNeeded && s.door) { s.doorOpen = true; s.sfx.push('door'); s.msg = 'The door is open!'; s.msgT = 2; }
        else if (!s.doorOpen) { s.msg = `Key ${s.keysHeld}/${s.keysNeeded}`; s.msgT = 1.5; }
      }
    }
    if (s.treasure && Math.abs(s.treasure.c * T + T / 2 - pc.x) < 16 && Math.abs(s.treasure.r * T + T / 2 - pc.y) < 16) {
      s.status = 'won'; s.score += 500 + (g.timeLimit ? Math.max(0, Math.round(g.timeLimit - s.t)) * 5 : 0); s.reason = 'Treasure found'; s.sfx.push('win'); return;
    }

    for (const e of s.enemies) {
      const sp = g.enemyBehavior === 'chase' ? Math.min(g.enemySpeed, g.moveSpeed * 0.85) : g.enemySpeed;
      const d = Math.hypot(pc.x - (e.x + e.w / 2), pc.y - (e.y + e.h / 2));
      if (g.enemyBehavior === 'chase' && d < 170) {
        const ux = (pc.x - (e.x + e.w / 2)) / d, uy = (pc.y - (e.y + e.h / 2)) / d;
        move(s, e, ux * sp * dt, 0); move(s, e, 0, uy * sp * dt);
      } else if (move(s, e, e.dx * sp * dt, e.dy * sp * dt)) { e.dx = -e.dx; e.dy = -e.dy; }
      if (s.invuln <= 0 && overlap(p, { x: e.x + 2, y: e.y + 2, w: e.w - 4, h: e.h - 4 })) {
        s.health--; s.invuln = 1.2; s.sfx.push('hit');
        if (s.health <= 0) { s.status = 'lost'; s.reason = 'Out of health'; s.sfx.push('lose'); return; }
      }
    }
    if (g.timeLimit > 0 && s.t >= g.timeLimit) { s.status = 'lost'; s.reason = 'Time is up'; s.sfx.push('lose'); }
  },

  render(s, ctx) {
    const a = s.cfg.appearance, p = s.player;
    drawBackground(ctx, a.background, 0);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const t = s.tiles[r][c], x = c * T, y = r * T;
      if (t === '#') {
        ctx.fillStyle = a.colors.solid; ctx.fillRect(x, y, T, T);
        ctx.fillStyle = shade(a.colors.solid, 0.2); ctx.fillRect(x, y, T, 4);
        ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(x, y + T - 4, T, 4);
      } else if (t === 'D' && !s.doorOpen) {
        ctx.fillStyle = '#92400e'; ctx.fillRect(x + 2, y + 2, T - 4, T - 4);
        ctx.fillStyle = a.colors.accent; ctx.beginPath(); ctx.arc(x + T / 2, y + T / 2, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (s.treasure) {
      const x = s.treasure.c * T, y = s.treasure.r * T + Math.sin(s.t * 3) * 2;
      ctx.fillStyle = shade(a.colors.accent, -0.4); ctx.fillRect(x + 6, y + 12, 20, 14);
      ctx.fillStyle = a.colors.accent; ctx.fillRect(x + 6, y + 8, 20, 8); ctx.fillRect(x + 14, y + 14, 4, 6);
    }
    for (const k of s.keys) if (!k.got) {
      const x = k.c * T + T / 2, y = k.r * T + T / 2 + Math.sin(s.t * 4 + k.c) * 2;
      ctx.strokeStyle = a.colors.accent; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x - 4, y, 5, 0, Math.PI * 2); ctx.moveTo(x + 1, y); ctx.lineTo(x + 10, y); ctx.moveTo(x + 7, y); ctx.lineTo(x + 7, y + 4); ctx.stroke();
    }
    for (const e of s.enemies) {
      ctx.fillStyle = a.colors.danger; ctx.beginPath(); ctx.arc(e.x + e.w / 2, e.y + e.h / 2, e.w / 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(e.x + 4, e.y + 6, 4, 5); ctx.fillRect(e.x + 12, e.y + 6, 4, 5);
    }
    if (s.invuln <= 0 || Math.floor(s.t * 14) % 2 === 0) drawCharacter(ctx, a.character, p.x, p.y, p.w, p.h, s.facing);
  },

  hud(s) {
    const g = s.cfg.gameplay;
    const left = `Health ${s.health}   Keys ${s.keysHeld}/${s.keysNeeded}${s.doorOpen ? ' (door open)' : ''}`;
    const right = g.timeLimit ? `Time ${Math.max(0, Math.ceil(g.timeLimit - s.t))}s   Score ${s.score}` : `Score ${s.score}`;
    return { left, right, center: s.msgT > 0 ? s.msg : '' };
  },
};
