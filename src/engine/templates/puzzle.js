import { clamp, W, H, TILE as T } from '../util.js';
import { drawBackground, drawCharacter, shade } from '../draw.js';

// Original levels (not copied from any published set). Legend: # wall, @ player, $ box, . goal, * box on goal, + player on goal.
// Every level is proven solvable by the BFS solver in tests/engine.test.mjs.
export const PUZZLES = [
  ['######', '#@ $.#', '######'],
  ['#######', '#.    #', '#  $  #', '#  @  #', '#######'],
  ['#######', '#.@   #', '#  $  #', '# $   #', '#   . #', '#######'],
  ['########', '#.     #', '# $$ . #', '#  @   #', '# $  . #', '########'],
  ['#########', '#   #   #', '# $ . $ #', '#   @   #', '#   #   #', '# . $ . #', '#########'],
];

export function parseLevel(rows) {
  const walls = new Set(), goals = new Set(), boxes = [];
  let player = null;
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  rows.forEach((row, r) => [...row].forEach((ch, c) => {
    const k = r * 100 + c;
    if (ch === '#') walls.add(k);
    if (ch === '.' || ch === '*' || ch === '+') goals.add(k);
    if (ch === '$' || ch === '*') boxes.push(k);
    if (ch === '@' || ch === '+') player = k;
  }));
  return { walls, goals, boxes, player, w, h };
}

const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

// Returns the new snapshot after trying to move, or null if blocked. Pure, shared by game and solver.
export function tryMove(level, st, dx, dy) {
  const pr = Math.floor(st.player / 100), pc = st.player % 100;
  const nr = pr + dy, nc = pc + dx, nk = nr * 100 + nc;
  if (level.walls.has(nk)) return null;
  const bi = st.boxes.indexOf(nk);
  if (bi >= 0) {
    const bk = (nr + dy) * 100 + (nc + dx);
    if (level.walls.has(bk) || st.boxes.includes(bk)) return null;
    const boxes = st.boxes.slice(); boxes[bi] = bk;
    return { player: nk, boxes, pushed: true };
  }
  return { player: nk, boxes: st.boxes, pushed: false };
}
export const isSolved = (level, boxes) => boxes.every((b) => level.goals.has(b));

function loadLevel(s, i) {
  s.li = i; s.level = parseLevel(PUZZLES[i]);
  s.cur = { player: s.level.player, boxes: s.level.boxes.slice() };
  s.history = []; s.moves = 0; s.pushes = 0; s.done = false; s.doneT = 0; s.holdT = 0;
}

export default {
  id: 'puzzle',
  name: 'Puzzle Game',
  description: 'Push every crate onto a goal. Think ahead — you can only push, never pull.',
  difficulty: 'Brain teaser',
  controls: [['Move / push', '← → ↑ ↓ or WASD'], ['Undo', 'Z'], ['Restart level', 'R'], ['Pause', 'P or Esc']],
  touch: [{ action: 'left', label: '◀', aria: 'Move left' }, { action: 'up', label: '▲', aria: 'Move up' }, { action: 'down', label: '▼', aria: 'Move down' }, { action: 'right', label: '▶', aria: 'Move right' }, { action: 'b', label: 'Undo', aria: 'Undo' }, { action: 'c', label: 'Restart', aria: 'Restart level' }],
  defaultBackground: { type: 'grid', color1: '#1e293b', color2: '#334155' },
  defaultColors: { solid: '#475569', accent: '#22c55e', danger: '#f59e0b' },
  defaults: { levels: 5, moveLimit: 0, undo: true },
  schema: [
    { path: 'gameplay.levels', label: 'Number of levels', type: 'range', section: 'Gameplay', min: 1, max: 5, step: 1 },
    { path: 'gameplay.moveLimit', label: 'Move limit per level', type: 'range', section: 'Gameplay', min: 0, max: 300, step: 10, unit: 'moves', help: '0 = unlimited. Levels need at most ~60 moves.' },
    { path: 'gameplay.undo', label: 'Allow undo (Z)', type: 'toggle', section: 'Gameplay' },
  ],

  init(cfg) {
    const s = { cfg, t: 0, status: 'playing', reason: '', score: 0, sfx: [], totalMoves: 0 };
    loadLevel(s, 0);
    return s;
  },

  update(s, input, dt) {
    if (s.status !== 'playing') return;
    const g = s.cfg.gameplay;
    s.t += dt;
    if (s.done) {
      s.doneT -= dt;
      if (s.doneT <= 0) {
        if (s.li + 1 >= g.levels) { s.status = 'won'; s.reason = 'All levels solved'; s.sfx.push('win'); }
        else loadLevel(s, s.li + 1);
      }
      return;
    }
    if (input.pressed.has('c')) { loadLevel(s, s.li); return; }
    if (input.pressed.has('b') && g.undo && s.history.length) {
      const prev = s.history.pop(); s.cur = prev.st; s.moves--; if (prev.pushed) s.pushes--; s.sfx.push('step'); return;
    }
    let dir = null;
    for (const k of ['left', 'right', 'up', 'down']) if (input.pressed.has(k)) dir = k;
    if (dir) s.holdT = 0.2;
    else {
      for (const k of ['left', 'right', 'up', 'down']) if (input.down.has(k)) dir = k;
      if (dir) { s.holdT -= dt; if (s.holdT > 0) dir = null; else s.holdT = 0.11; }
    }
    if (!dir) return;
    s.facing = dir === 'left' ? -1 : 1;
    const next = tryMove(s.level, s.cur, ...DIRS[dir]);
    if (!next) return;
    s.history.push({ st: s.cur, pushed: next.pushed });
    s.cur = { player: next.player, boxes: next.boxes };
    s.moves++; s.totalMoves++; if (next.pushed) { s.pushes++; s.sfx.push('push'); } else s.sfx.push('step');
    if (isSolved(s.level, s.cur.boxes)) { s.done = true; s.doneT = 0.7; s.score += 100; s.sfx.push('coin'); }
    else if (g.moveLimit > 0 && s.moves >= g.moveLimit) { s.status = 'lost'; s.reason = 'Out of moves'; s.sfx.push('lose'); }
  },

  render(s, ctx) {
    const a = s.cfg.appearance, L = s.level;
    drawBackground(ctx, a.background, 0);
    const ox = Math.floor((W - L.w * T) / 2), oy = Math.floor((H - L.h * T) / 2) + 10;
    for (let r = 0; r < L.h; r++) for (let c = 0; c < L.w; c++) {
      const k = r * 100 + c, x = ox + c * T, y = oy + r * T;
      if (L.walls.has(k)) {
        ctx.fillStyle = a.colors.solid; ctx.fillRect(x, y, T, T);
        ctx.fillStyle = shade(a.colors.solid, 0.2); ctx.fillRect(x, y, T, 4);
        ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(x, y + T - 4, T, 4);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(x + 1, y + 1, T - 2, T - 2);
        if (L.goals.has(k)) { ctx.strokeStyle = a.colors.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x + T / 2, y + T / 2, 8, 0, Math.PI * 2); ctx.stroke(); }
      }
    }
    for (const b of s.cur.boxes) {
      const x = ox + (b % 100) * T, y = oy + Math.floor(b / 100) * T, on = L.goals.has(b);
      ctx.fillStyle = on ? a.colors.accent : a.colors.danger; ctx.fillRect(x + 3, y + 3, T - 6, T - 6);
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; ctx.strokeRect(x + 5, y + 5, T - 10, T - 10);
      ctx.beginPath(); ctx.moveTo(x + 5, y + 5); ctx.lineTo(x + T - 5, y + T - 5); ctx.moveTo(x + T - 5, y + 5); ctx.lineTo(x + 5, y + T - 5); ctx.stroke();
    }
    const px = ox + (s.cur.player % 100) * T, py = oy + Math.floor(s.cur.player / 100) * T;
    drawCharacter(ctx, a.character, px + 4, py + 3, T - 8, T - 6, s.facing || 1);
  },

  hud(s) {
    const g = s.cfg.gameplay;
    return {
      left: `Level ${s.li + 1}/${g.levels}   Moves ${s.moves}${g.moveLimit ? '/' + g.moveLimit : ''}   Pushes ${s.pushes}`,
      right: `Score ${s.score}`,
      center: s.done ? 'Level solved!' : '',
    };
  },
};
