import { clamp, overlap, W, H, TILE as T } from '../util.js';
import { drawBackground, drawCharacter, drawCoin, shade } from '../draw.js';

const ROWS = 13;
const GRAV = 1800;

// Levels are built from a few readable operations so alignment mistakes are impossible.
function build(width, ops) {
  const g = Array.from({ length: ROWS }, () => Array(width).fill('.'));
  const put = (r, c, ch) => { if (r >= 0 && r < ROWS && c >= 0 && c < width) g[r][c] = ch; };
  const span = (r, c0, c1, ch) => { for (let c = c0; c <= c1; c++) put(r, c, ch); };
  for (const [op, a, b, c] of ops) {
    if (op === 'ground') { span(11, a, b, '#'); span(12, a, b, '#'); }
    else if (op === 'stack') { for (let r = a; r <= 10; r++) span(r, b, c, '#'); }
    else if (op === 'plat') span(a, b, c, '=');
    else if (op === 'coins') span(a, b, c, 'o');
    else if (op === 'enemy') put(a, b, 'E');
    else if (op === 'spikes') span(10, a, b, '^');
    else if (op === 'start') put(10, a, 'P');
    else if (op === 'flag') put(10, a, 'F');
  }
  return g.map((r) => r.join(''));
}

export const LEVELS = {
  meadow: build(64, [
    ['ground', 0, 13], ['ground', 16, 31], ['ground', 34, 45], ['ground', 48, 63],
    ['start', 2], ['coins', 9, 5, 7],
    ['plat', 9, 9, 11], ['coins', 8, 9, 11],
    ['enemy', 10, 20], ['spikes', 24, 24], ['coins', 8, 24, 24],
    ['stack', 10, 28, 29], ['coins', 9, 28, 29],
    ['plat', 9, 36, 38], ['plat', 7, 40, 42], ['coins', 6, 40, 42], ['enemy', 10, 44],
    ['stack', 10, 50, 50], ['stack', 9, 51, 51], ['stack', 8, 52, 55], ['coins', 7, 52, 55],
    ['stack', 9, 56, 57], ['stack', 10, 58, 58], ['flag', 61],
  ]),
  cliffs: build(70, [
    ['ground', 0, 10], ['ground', 13, 22], ['ground', 25, 34], ['ground', 37, 44], ['ground', 47, 53], ['ground', 56, 69],
    ['start', 1], ['spikes', 4, 4], ['spikes', 8, 8], ['coins', 9, 2, 2], ['coins', 8, 4, 4], ['coins', 8, 8, 8],
    ['enemy', 10, 17], ['enemy', 10, 20], ['plat', 9, 14, 16], ['coins', 8, 14, 16],
    ['stack', 10, 26, 27], ['stack', 9, 28, 29], ['coins', 8, 28, 29], ['spikes', 32, 32],
    ['plat', 9, 38, 40], ['coins', 8, 38, 40], ['plat', 7, 42, 43], ['coins', 6, 42, 43],
    ['enemy', 10, 50], ['coins', 9, 48, 52],
    ['spikes', 60, 60], ['coins', 8, 58, 59], ['enemy', 10, 64], ['flag', 67],
  ]),
};

const tileAt = (s, c, r) => {
  if (c < 0 || c >= s.cols) return '#';
  if (r < 0 || r >= ROWS) return '.';
  return s.tiles[r][c];
};
const solid = (s, c, r) => tileAt(s, c, r) === '#';
const supports = (s, px, py) => { const t = tileAt(s, Math.floor(px / T), Math.floor(py / T)); return t === '#' || t === '='; };
const jumpVel = (g) => Math.sqrt(2 * GRAV * g.jumpHeight * T);

function moveX(s, p, dx) {
  p.x += dx;
  const r0 = Math.floor(p.y / T), r1 = Math.floor((p.y + p.h - 0.01) / T);
  if (dx > 0) {
    const c = Math.floor((p.x + p.w) / T);
    for (let r = r0; r <= r1; r++) if (solid(s, c, r)) { p.x = c * T - p.w; p.vx = 0; break; }
  } else if (dx < 0) {
    const c = Math.floor(p.x / T);
    for (let r = r0; r <= r1; r++) if (solid(s, c, r)) { p.x = (c + 1) * T; p.vx = 0; break; }
  }
}

function moveY(s, p, dy) {
  const prevBottom = p.y + p.h;
  p.y += dy;
  const c0 = Math.floor(p.x / T), c1 = Math.floor((p.x + p.w - 0.01) / T);
  if (dy >= 0) {
    const r = Math.floor((p.y + p.h) / T);
    for (let c = c0; c <= c1; c++) {
      const t = tileAt(s, c, r);
      if (t === '#' || (t === '=' && prevBottom <= r * T + 0.5)) { p.y = r * T - p.h; p.vy = 0; p.onGround = true; break; }
    }
  } else {
    const r = Math.floor(p.y / T);
    for (let c = c0; c <= c1; c++) if (solid(s, c, r)) { p.y = (r + 1) * T; p.vy = 0; break; }
  }
}

function hurt(s) {
  if (s.invuln > 0) return;
  s.lives--;
  s.sfx.push('hit');
  if (s.lives <= 0) { s.status = 'lost'; s.reason = 'Out of lives'; s.sfx.push('lose'); return; }
  respawn(s);
}

function respawn(s) {
  const p = s.player;
  p.x = s.checkpoint.x; p.y = s.checkpoint.y; p.vx = 0; p.vy = 0;
  s.invuln = 1.6;
}

export default {
  id: 'platformer',
  name: 'Platformer',
  description: 'Run, jump, stomp enemies and collect coins on the way to the flag.',
  difficulty: 'Easy to customise',
  controls: [['Move', '← → or A D'], ['Jump', '↑, W or Space'], ['Pause', 'P or Esc']],
  touch: [{ action: 'left', label: '◀', aria: 'Move left' }, { action: 'right', label: '▶', aria: 'Move right' }, { action: 'a', label: 'Jump', aria: 'Jump' }],
  defaultBackground: { type: 'gradient', color1: '#7dd3fc', color2: '#e0f2fe' },
  defaultColors: { solid: '#65a30d', accent: '#facc15', danger: '#dc2626' },
  defaults: { level: 'meadow', lives: 3, moveSpeed: 200, jumpHeight: 3.6, doubleJump: false, enemies: true, enemySpeed: 50, requireAllCoins: false },
  schema: [
    { path: 'gameplay.level', label: 'Level', type: 'select', section: 'Gameplay', options: [{ value: 'meadow', label: 'Meadow (easier)' }, { value: 'cliffs', label: 'Cliffs (harder)' }] },
    { path: 'gameplay.lives', label: 'Lives', type: 'range', section: 'Gameplay', min: 1, max: 9, step: 1 },
    { path: 'gameplay.moveSpeed', label: 'Move speed', type: 'range', section: 'Gameplay', min: 140, max: 300, step: 10, unit: 'px/s' },
    { path: 'gameplay.jumpHeight', label: 'Jump height', type: 'range', section: 'Gameplay', min: 2.5, max: 5.5, step: 0.1, unit: 'tiles', help: 'Levels are always completable at the minimum.' },
    { path: 'gameplay.doubleJump', label: 'Double jump', type: 'toggle', section: 'Gameplay' },
    { path: 'gameplay.enemies', label: 'Enemies', type: 'toggle', section: 'Gameplay' },
    { path: 'gameplay.enemySpeed', label: 'Enemy speed', type: 'range', section: 'Gameplay', min: 20, max: 120, step: 5, unit: 'px/s', when: (c) => c.gameplay.enemies },
    { path: 'gameplay.requireAllCoins', label: 'Need every coin to finish', type: 'toggle', section: 'Gameplay' },
  ],

  init(cfg) {
    const g = cfg.gameplay;
    const rows = LEVELS[g.level] || LEVELS.meadow;
    const s = {
      cfg, level: g.level, cols: rows[0].length, tiles: rows.map((r) => r.split('')), coins: [], enemies: [], flag: null,
      lives: g.lives, score: 0, collected: 0, total: 0, camX: 0, t: 0, invuln: 0, msg: '', msgT: 0, status: 'playing', reason: '',
      sfx: [], checkpointT: 0,
    };
    let start = { c: 1, r: 10 };
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < s.cols; c++) {
      const ch = s.tiles[r][c];
      if (ch === 'o') { s.coins.push({ x: c * T + T / 2, y: r * T + T / 2, got: false }); s.tiles[r][c] = '.'; }
      else if (ch === 'E') {
        s.tiles[r][c] = '.';
        if (g.enemies) s.enemies.push({ x: c * T + 3, y: (r + 1) * T - 26, w: 26, h: 26, vx: -g.enemySpeed, alive: true });
      } else if (ch === 'P') { start = { c, r }; s.tiles[r][c] = '.'; }
      else if (ch === 'F') { s.flag = { c, r }; s.tiles[r][c] = '.'; }
    }
    s.total = s.coins.length;
    s.player = { x: start.c * T + 4, y: (start.r + 1) * T - 28, w: 24, h: 28, vx: 0, vy: 0, onGround: false, facing: 1, coyote: 0, buffer: 0, jumps: 0 };
    s.checkpoint = { x: s.player.x, y: s.player.y };
    return s;
  },

  update(s, input, dt) {
    if (s.status !== 'playing') return;
    const g = s.cfg.gameplay, p = s.player;
    s.t += dt; s.invuln = Math.max(0, s.invuln - dt); s.msgT -= dt;

    const dir = (input.down.has('right') ? 1 : 0) - (input.down.has('left') ? 1 : 0);
    if (dir) p.facing = dir;
    const target = dir * g.moveSpeed, acc = g.moveSpeed * 14 * dt;
    p.vx += clamp(target - p.vx, -acc, acc);

    const jumpDown = input.down.has('up') || input.down.has('a');
    if (input.pressed.has('up') || input.pressed.has('a')) p.buffer = 0.1;
    p.buffer -= dt;
    if (p.buffer > 0) {
      if (p.coyote > 0) { p.vy = -jumpVel(g); p.coyote = 0; p.buffer = 0; p.jumps = 1; s.sfx.push('jump'); }
      else if (g.doubleJump && !p.onGround && p.jumps === 1) { p.vy = -jumpVel(g) * 0.92; p.jumps = 2; p.buffer = 0; s.sfx.push('jump'); }
    }
    p.vy = Math.min(900, p.vy + GRAV * (p.vy < 0 && !jumpDown ? 2.2 : 1) * dt);

    p.onGround = false;
    moveX(s, p, p.vx * dt);
    p.x = clamp(p.x, 0, s.cols * T - p.w);
    moveY(s, p, p.vy * dt);
    if (p.onGround) { p.coyote = 0.08; p.jumps = 0; } else p.coyote -= dt;

    if (p.y > ROWS * T + 64) { s.sfx.push('hit'); s.lives--; if (s.lives <= 0) { s.status = 'lost'; s.reason = 'Fell into a pit'; s.sfx.push('lose'); return; } respawn(s); }

    // checkpoint: last safe ground (not next to spikes)
    s.checkpointT -= dt;
    if (p.onGround && s.checkpointT <= 0) {
      const c = Math.floor((p.x + p.w / 2) / T), r = Math.floor((p.y + p.h + 1) / T);
      let safe = solid(s, c, r) && solid(s, Math.floor(p.x / T), r) && solid(s, Math.floor((p.x + p.w - 0.01) / T), r);
      for (let dc = -1; dc <= 1; dc++) if (tileAt(s, c + dc, r - 1) === '^') safe = false;
      for (const e of s.enemies) if (e.alive && Math.abs(e.x - p.x) < 70) safe = false;
      if (safe) { s.checkpoint = { x: p.x, y: p.y }; s.checkpointT = 0.25; }
    }

    // spikes
    const c0 = Math.floor(p.x / T) - 1, c1 = Math.floor((p.x + p.w) / T) + 1;
    for (let r = Math.floor(p.y / T) - 1; r <= Math.floor((p.y + p.h) / T) + 1; r++) for (let c = c0; c <= c1; c++) {
      if (tileAt(s, c, r) === '^' && overlap(p, { x: c * T + 5, y: r * T + 16, w: T - 10, h: 16 })) { hurt(s); if (s.status !== 'playing') return; }
    }

    for (const co of s.coins) {
      if (!co.got && Math.abs(co.x - (p.x + p.w / 2)) < 16 && Math.abs(co.y - (p.y + p.h / 2)) < 18) { co.got = true; s.collected++; s.score += 10; s.sfx.push('coin'); }
    }

    for (const e of s.enemies) {
      if (!e.alive) continue;
      e.x += e.vx * dt;
      const front = e.vx > 0 ? e.x + e.w + 1 : e.x - 1;
      if (solid(s, Math.floor(front / T), Math.floor((e.y + e.h / 2) / T)) || !supports(s, front, e.y + e.h + 2)) {
        e.vx = -e.vx;
        e.x += e.vx * dt * 2;
      }
      if (overlap(p, e)) {
        if (p.vy > 0 && p.y + p.h - e.y < 16) { e.alive = false; p.vy = -jumpVel(g) * 0.6; p.jumps = 1; s.score += 50; s.sfx.push('stomp'); }
        else { hurt(s); if (s.status !== 'playing') return; }
      }
    }

    if (s.flag && overlap(p, { x: s.flag.c * T + 8, y: (s.flag.r - 6) * T, w: 16, h: 7 * T })) {
      if (g.requireAllCoins && s.collected < s.total) { s.msg = `Collect every coin first (${s.total - s.collected} left)`; s.msgT = 2; }
      else { s.status = 'won'; s.score += s.lives * 100; s.reason = 'Reached the flag'; s.sfx.push('win'); }
    }
    s.camX = clamp(p.x + p.w / 2 - W / 2, 0, s.cols * T - W);
  },

  render(s, ctx) {
    const a = s.cfg.appearance, cam = Math.round(s.camX), p = s.player;
    drawBackground(ctx, a.background, cam);
    ctx.save(); ctx.translate(-cam, 0);
    const c0 = Math.floor(cam / T), c1 = Math.min(s.cols - 1, c0 + W / T + 1);
    for (let r = 0; r < ROWS; r++) for (let c = c0; c <= c1; c++) {
      const t = s.tiles[r][c], x = c * T, y = r * T;
      if (t === '#') {
        ctx.fillStyle = a.colors.solid; ctx.fillRect(x, y, T, T);
        if (!solid(s, c, r - 1)) { ctx.fillStyle = shade(a.colors.solid, 0.35); ctx.fillRect(x, y, T, 6); }
        ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(x, y + T - 2, T, 2); ctx.fillRect(x + T - 2, y, 2, T);
      } else if (t === '=') {
        ctx.fillStyle = shade(a.colors.solid, -0.15); ctx.fillRect(x, y, T, 10);
        ctx.fillStyle = shade(a.colors.solid, 0.35); ctx.fillRect(x, y, T, 4);
      } else if (t === '^') {
        ctx.fillStyle = a.colors.danger;
        for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.moveTo(x + i * 16, y + T); ctx.lineTo(x + i * 16 + 8, y + 12); ctx.lineTo(x + i * 16 + 16, y + T); ctx.fill(); }
      }
    }
    if (s.flag) {
      const x = s.flag.c * T + 14, y = (s.flag.r - 6) * T;
      ctx.fillStyle = '#e5e7eb'; ctx.fillRect(x, y, 4, 7 * T);
      ctx.fillStyle = a.colors.accent; ctx.beginPath(); ctx.moveTo(x + 4, y + 2); ctx.lineTo(x + 30, y + 14); ctx.lineTo(x + 4, y + 26); ctx.fill();
    }
    for (const co of s.coins) if (!co.got) drawCoin(ctx, co.x, co.y + Math.sin(s.t * 3 + co.x) * 2, a.colors.accent, s.t);
    for (const e of s.enemies) {
      if (!e.alive) continue;
      ctx.fillStyle = a.colors.danger; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(e.x, e.y, e.w, e.h, 8) : ctx.rect(e.x, e.y, e.w, e.h); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(e.x + 5, e.y + 7, 5, 6); ctx.fillRect(e.x + 16, e.y + 7, 5, 6);
      ctx.fillStyle = '#111'; ctx.fillRect(e.x + 6, e.y + 9, 3, 4); ctx.fillRect(e.x + 17, e.y + 9, 3, 4);
    }
    if (s.invuln <= 0 || Math.floor(s.t * 14) % 2 === 0) drawCharacter(ctx, a.character, p.x - 2, p.y, p.w + 4, p.h, p.facing);
    ctx.restore();
  },

  hud(s) {
    return { left: `Lives ${s.lives}   Coins ${s.collected}/${s.total}`, right: `Score ${s.score}`, center: s.msgT > 0 ? s.msg : '' };
  },
};
