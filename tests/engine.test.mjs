// Headless tests for the Developers Zone engine. Run: node --test tests/engine.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createDefaultConfig, sanitizeConfig, getSchema } from '../src/engine/config.js';
import { TEMPLATE_LIST, TEMPLATES } from '../src/engine/templates/index.js';
import { createSim, stepSim, STEP } from '../src/engine/core.js';
import { press, release } from '../src/engine/input.js';
import { platformerBot, runnerBot } from './helpers/bots.mjs';
import { LEVELS } from '../src/engine/templates/platformer.js';
import { PUZZLES, parseLevel, tryMove, isSolved } from '../src/engine/templates/puzzle.js';
import { makeMaze, mapRows } from '../src/engine/templates/topdown.js';

const T = 32;
const cfgOf = (id, gp = {}, extra = {}) => { const c = createDefaultConfig(id); Object.assign(c.gameplay, gp); Object.assign(c, extra); return c; };
const run = (sim, seconds, each) => { const n = Math.round(seconds / STEP); for (let i = 0; i < n && sim.s.status === 'playing'; i++) { if (each) each(sim, i); stepSim(sim); } };

// ---------------------------------------------------------------- config
test('every template default config is valid and warning-free', () => {
  for (const t of TEMPLATE_LIST) {
    const r = sanitizeConfig(createDefaultConfig(t.id));
    assert.equal(r.ok, true, t.id); assert.deepEqual(r.warnings, [], t.id);
    assert.deepEqual(r.config, createDefaultConfig(t.id));
  }
});
test('sanitize: structural problems are rejected with a message', () => {
  assert.equal(sanitizeConfig('{nope').ok, false);
  assert.equal(sanitizeConfig('[]').ok, false);
  assert.equal(sanitizeConfig({ format: 'x' }).ok, false);
  assert.equal(sanitizeConfig({ format: 'workshop-game', version: 99, template: 'runner' }).ok, false);
  assert.match(sanitizeConfig({ format: 'workshop-game', version: 1, template: 'evil' }).error, /Unknown template/);
  assert.equal(sanitizeConfig('x'.repeat(300000)).ok, false);
});
test('sanitize: out-of-range and wrong-typed values are corrected with warnings', () => {
  const c = createDefaultConfig('platformer');
  c.gameplay.lives = 999; c.gameplay.moveSpeed = 'fast'; c.gameplay.jumpHeight = 0; c.gameplay.level = 'nope';
  c.appearance.character.color = 'red'; c.appearance.background.type = 'javascript:alert(1)'; c.title = 'x'.repeat(500);
  const r = sanitizeConfig(c);
  assert.equal(r.ok, true);
  assert.equal(r.config.gameplay.lives, 9); assert.equal(r.config.gameplay.moveSpeed, 200); assert.equal(r.config.gameplay.jumpHeight, 2.5);
  assert.equal(r.config.gameplay.level, 'meadow'); assert.equal(r.config.appearance.character.color, '#f5a524');
  assert.equal(r.config.appearance.background.type, 'gradient'); assert.equal(r.config.title.length, 60);
  assert.ok(r.warnings.length >= 7);
});
test('sanitize: unknown fields are dropped and prototype pollution is impossible', () => {
  const evil = '{"format":"workshop-game","version":1,"template":"runner","__proto__":{"polluted":true},"gameplay":{"__proto__":{"polluted2":true},"constructor":{"prototype":{"polluted3":1}},"lives":2},"onload":"alert(1)","extra":{"a":1}}';
  const r = sanitizeConfig(evil);
  assert.equal(r.ok, true); assert.equal(r.config.gameplay.lives, 2);
  assert.equal(({}).polluted, undefined); assert.equal(({}).polluted2, undefined); assert.equal(({}).polluted3, undefined);
  assert.equal('onload' in r.config, false); assert.equal('extra' in r.config, false);
});
test('sanitize: runner top speed is never below start speed', () => {
  const r = sanitizeConfig(cfgOf('runner', { startSpeed: 400, maxSpeed: 200 }));
  assert.equal(r.config.gameplay.maxSpeed, 400); assert.ok(r.warnings.some((w) => /Top speed/.test(w)));
});
test('sanitize: step snapping keeps decimals clean', () => {
  assert.equal(sanitizeConfig(cfgOf('platformer', { jumpHeight: 3.64 })).config.gameplay.jumpHeight, 3.6);
});
test('every gameplay schema entry is referenced by its template (no dead controls)', () => {
  for (const t of TEMPLATE_LIST) {
    const src = fs.readFileSync(new URL(`../src/engine/templates/${t.id}.js`, import.meta.url), 'utf8');
    for (const e of t.schema) {
      const key = e.path.split('.').pop();
      const uses = src.split(new RegExp(`\\b${key}\\b`)).length - 1;
      // one occurrence is the defaults entry, one the schema path; a real control needs at least one more
      assert.ok(uses >= 3, `${t.id}: "${key}" is not used by game code`);
    }
    for (const e of getSchema(t.id)) if (e.type === 'range') assert.ok(e.min < e.max && e.step > 0, e.path);
  }
});
test('schema defaults sit inside their own ranges', () => {
  for (const t of TEMPLATE_LIST) for (const e of t.schema) if (e.type === 'range') {
    const v = t.defaults[e.path.split('.')[1]];
    assert.ok(v >= e.min && v <= e.max, `${t.id}.${e.path} default ${v}`);
  }
});

// ---------------------------------------------------------------- platformer
test('platformer levels: shape, one start, one flag', () => {
  for (const [name, rows] of Object.entries(LEVELS)) {
    assert.equal(rows.length, 13); assert.ok(rows.every((r) => r.length === rows[0].length), name);
    const all = rows.join('');
    assert.equal((all.match(/P/g) || []).length, 1, name); assert.equal((all.match(/F/g) || []).length, 1, name);
    assert.ok((all.match(/o/g) || []).length >= 8, name);
  }
});

for (const level of ['meadow', 'cliffs']) {
  for (const [label, gp] of [['default', {}], ['minimum speed and jump', { moveSpeed: 140, jumpHeight: 2.5 }], ['maximum speed and jump', { moveSpeed: 300, jumpHeight: 5.5 }]]) {
    test(`platformer ${level} is completable by a simple bot (${label})`, () => {
      const sim = createSim(cfgOf('platformer', { level, ...gp, lives: 9 }));
      run(sim, 150, platformerBot);
      assert.equal(sim.s.status, 'won', `status ${sim.s.status} reason ${sim.s.reason} x=${Math.round(sim.s.player.x)} lives=${sim.s.lives}`);
    });
  }
}
test('platformer: moveSpeed changes distance travelled', () => {
  const d = (v) => { const sim = createSim(cfgOf('platformer', { moveSpeed: v })); const x0 = sim.s.player.x; press(sim.input, 'right'); run(sim, 0.8); return sim.s.player.x - x0; };
  const slow = d(140), fast = d(300);
  assert.ok(fast > slow * 1.7, `${slow} vs ${fast}`);
});
test('platformer: jumpHeight sets the real jump peak', () => {
  for (const h of [2.5, 3.6, 5.5]) {
    const sim = createSim(cfgOf('platformer', { jumpHeight: h, enemies: false }));
    run(sim, 0.3); const y0 = sim.s.player.y; let min = y0;
    press(sim.input, 'a');
    for (let i = 0; i < 120 * 1.2; i++) { stepSim(sim); min = Math.min(min, sim.s.player.y); }
    assert.ok(Math.abs((y0 - min) / T - h) < 0.12, `target ${h} got ${((y0 - min) / T).toFixed(2)}`);
  }
});
test('platformer: double jump only works when enabled', () => {
  const peak = (dj) => {
    const sim = createSim(cfgOf('platformer', { doubleJump: dj, enemies: false })); run(sim, 0.3);
    const y0 = sim.s.player.y; let min = y0; press(sim.input, 'a'); run(sim, 0.35); release(sim.input, 'a'); press(sim.input, 'a');
    for (let i = 0; i < 240; i++) { stepSim(sim); min = Math.min(min, sim.s.player.y); }
    return y0 - min;
  };
  assert.ok(peak(true) > peak(false) + 20);
});
test('platformer: enemies toggle, lives, requireAllCoins', () => {
  assert.equal(createSim(cfgOf('platformer', { enemies: false })).s.enemies.length, 0);
  assert.ok(createSim(cfgOf('platformer', { enemies: true })).s.enemies.length >= 2);
  assert.equal(createSim(cfgOf('platformer', { lives: 7 })).s.lives, 7);
  for (const [req, expected] of [[true, 'playing'], [false, 'won']]) {
    const sim = createSim(cfgOf('platformer', { requireAllCoins: req, enemies: false }));
    const f = sim.s.flag; sim.s.player.x = f.c * T + 4; sim.s.player.y = f.r * T + 4;
    stepSim(sim); assert.equal(sim.s.status, expected); if (req) assert.match(sim.s.msg, /Collect every coin/);
  }
});
test('platformer: spikes and pits cost lives, last life ends the game', () => {
  const sim = createSim(cfgOf('platformer', { lives: 2, enemies: false }));
  sim.s.player.y = 20 * T; stepSim(sim); assert.equal(sim.s.lives, 1); assert.equal(sim.s.status, 'playing');
  sim.s.player.y = 20 * T; stepSim(sim); assert.equal(sim.s.status, 'lost');
});
test('platformer: stomping defeats an enemy and scores', () => {
  const sim = createSim(cfgOf('platformer'));
  const e = sim.s.enemies[0]; sim.s.player.x = e.x; sim.s.player.y = e.y - 24; sim.s.player.vy = 200;
  stepSim(sim); assert.equal(e.alive, false); assert.equal(sim.s.lives, 3); assert.ok(sim.s.score >= 50);
});

// ---------------------------------------------------------------- runner
for (const [label, gp] of [['default', {}], ['fast and dense', { startSpeed: 400, maxSpeed: 520, density: 5 }], ['low jump', { jumpHeight: 70, density: 5 }], ['high jump slow', { jumpHeight: 150, startSpeed: 160, maxSpeed: 200, density: 1 }]]) {
  test(`runner: a simple bot clears every obstacle without a hit (${label})`, () => {
    const sim = createSim(cfgOf('runner', gp), 5);
    run(sim, 90, runnerBot);
    assert.equal(sim.s.lives, sim.s.cfg.gameplay.lives, `lost lives; dist ${Math.round(sim.s.dist / 32)} m`);
    assert.ok(sim.s.dist / 32 > 100);
  });
}
test('runner: speed ramps, goalDistance wins, hitting obstacles ends the game', () => {
  const sim = createSim(cfgOf('runner', { startSpeed: 200, maxSpeed: 400, acceleration: 20 })); run(sim, 5); assert.ok(sim.s.speed > 280 && sim.s.speed <= 400);
  const a = createSim(cfgOf('runner', { goalDistance: 50 }), 3); run(a, 120, runnerBot); assert.equal(a.s.status, 'won');
  const b = createSim(cfgOf('runner', { lives: 1 })); run(b, 60); assert.equal(b.s.status, 'lost');
  assert.equal(createSim(cfgOf('runner', { flyers: false }), 2).s.obstacles.length, 0);
});
test('runner: flyers are only generated when enabled; coins toggle', () => {
  const count = (gp) => { const sim = createSim(cfgOf('runner', gp), 9); let fl = 0, co = 0; for (let i = 0; i < 120 * 40 && sim.s.status === 'playing'; i++) { runnerBot(sim); stepSim(sim); fl += sim.s.obstacles.filter((o) => o.type === 'flyer' && o.x > 600).length; co += sim.s.coins.length; } return { fl, co }; };
  assert.equal(count({ flyers: false }).fl, 0); assert.ok(count({ flyers: true }).fl > 0);
  assert.equal(count({ coins: false }).co, 0); assert.ok(count({ coins: true }).co > 0);
});

// ---------------------------------------------------------------- top-down
function bfs(rows, from, passDoor) {
  const g = rows.map((r) => r.split('')); const seen = new Set([from.join()]); const q = [from];
  while (q.length) { const [r, c] = q.shift(); for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nr = r + dr, nc = c + dc, ch = g[nr]?.[nc]; if (ch === undefined || ch === '#' || (ch === 'D' && !passDoor) || seen.has([nr, nc].join())) continue; seen.add([nr, nc].join()); q.push([nr, nc]); } }
  return (r, c) => seen.has([r, c].join());
}
function checkTopdownMap(rows, label) {
  assert.equal(rows.length, 13, label); assert.ok(rows.every((r) => r.length === 20), label);
  const find = (ch) => { const o = []; rows.forEach((r, ri) => [...r].forEach((x, ci) => { if (x === ch) o.push([ri, ci]); })); return o; };
  const [P] = find('P'), [Tr] = find('T'), keys = find('K'), doors = find('D'), enemies = find('E');
  assert.ok(P && Tr, label); assert.equal(find('P').length, 1, label); assert.ok(keys.length >= 3, label); assert.equal(doors.length >= 1, true, label);
  const noDoor = bfs(rows, P, false), withDoor = bfs(rows, P, true);
  for (const k of keys) assert.ok(noDoor(...k), `${label}: key unreachable`);
  assert.ok(!noDoor(...Tr), `${label}: treasure reachable without door`);
  assert.ok(withDoor(...Tr), `${label}: treasure unreachable`);
  for (const e of enemies) assert.ok(Math.hypot(e[0] - P[0], e[1] - P[1]) > 4, `${label}: enemy too close to start`);
  return enemies.length;
}
test('top-down: dungeon map is valid and solvable', () => { assert.equal(checkTopdownMap(mapRows({ map: 'dungeon' }), 'dungeon'), 6); });
test('top-down: all 999 generated mazes are solvable and fair', () => { for (let seed = 1; seed <= 999; seed++) checkTopdownMap(makeMaze(seed), `maze ${seed}`); });
test('top-down: different maze numbers give different mazes; same number is stable', () => {
  assert.notEqual(makeMaze(1).join(), makeMaze(2).join()); assert.equal(makeMaze(5).join(), makeMaze(5).join());
});

function tilePath(s, from, to) {
  const key = (r, c) => r * 100 + c; const prev = new Map([[key(...from), null]]); const q = [from];
  while (q.length) { const [r, c] = q.shift(); if (r === to[0] && c === to[1]) break;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nr = r + dr, nc = c + dc, ch = s.tiles[nr]?.[nc]; if (ch === undefined || ch === '#' || (ch === 'D' && !s.doorOpen) || prev.has(key(nr, nc))) continue; prev.set(key(nr, nc), [r, c]); q.push([nr, nc]); } }
  let cur = to; const path = []; while (cur && prev.has(key(...cur))) { path.unshift(cur); cur = prev.get(key(...cur)); } return path;
}
function topdownBot(sim) {
  const s = sim.s, inp = sim.input, p = s.player;
  const here = [Math.floor((p.y + 10) / T), Math.floor((p.x + 10) / T)];
  const keys = s.keys.filter((k) => !k.got);
  const target = s.keysHeld < s.keysNeeded && keys.length ? keys.sort((a, b) => Math.abs(a.r - here[0]) + Math.abs(a.c - here[1]) - Math.abs(b.r - here[0]) - Math.abs(b.c - here[1]))[0] : s.treasure;
  const tt = target.c !== undefined ? [target.r, target.c] : target;
  for (const a of ['left', 'right', 'up', 'down']) release(inp, a);
  const path = tilePath(s, here, tt); const nx = path[1] || path[0]; if (!nx) return;
  const cx = nx[1] * T + 16, cy = nx[0] * T + 16, px = p.x + 10, py = p.y + 10;
  const horiz = nx[0] === here[0] && nx[1] !== here[1];
  if (horiz) { if (Math.abs(py - (here[0] * T + 16)) > 3) press(inp, py < here[0] * T + 16 ? 'down' : 'up'); else press(inp, cx > px ? 'right' : 'left'); }
  else if (nx[1] === here[1] && nx[0] !== here[0]) { if (Math.abs(px - (here[1] * T + 16)) > 3) press(inp, px < here[1] * T + 16 ? 'right' : 'left'); else press(inp, cy > py ? 'down' : 'up'); }
  else { if (Math.abs(cx - px) > 2) press(inp, cx > px ? 'right' : 'left'); if (Math.abs(cy - py) > 2) press(inp, cy > py ? 'down' : 'up'); }
}
for (const [label, gp] of [['dungeon', { map: 'dungeon', enemyCount: 0 }], ['maze 7', { map: 'maze', mazeSeed: 7, enemyCount: 0 }], ['maze 321', { map: 'maze', mazeSeed: 321, enemyCount: 0 }], ['dungeon, 1 key needed', { enemyCount: 0, keysNeeded: 1 }]]) {
  test(`top-down: collecting keys, opening the door and reaching the treasure wins (${label})`, () => {
    const sim = createSim(cfgOf('topdown', gp)); run(sim, 120, topdownBot);
    assert.equal(sim.s.status, 'won', `${sim.s.status} keys ${sim.s.keysHeld}/${sim.s.keysNeeded}`); assert.ok(sim.s.doorOpen);
  });
}
test('top-down: door stays closed without enough keys; keysNeeded is honoured', () => {
  const sim = createSim(cfgOf('topdown', { keysNeeded: 2, enemyCount: 0 }));
  const door = sim.s.door; assert.equal(sim.s.doorOpen, false);
  sim.s.player.x = door.c * T + 6; sim.s.player.y = (door.r + 1) * T + 6; press(sim.input, 'up'); run(sim, 1);
  assert.equal(sim.s.status, 'playing'); assert.ok(sim.s.player.y > door.r * T + T - 2, 'player passed through a closed door');
  for (const k of sim.s.keys.slice(0, 2)) { sim.s.player.x = k.c * T + 6; sim.s.player.y = k.r * T + 6; stepSim(sim); }
  assert.equal(sim.s.doorOpen, true);
});
test('top-down: enemies, timer, health, moveSpeed', () => {
  assert.equal(createSim(cfgOf('topdown', { enemyCount: 0 })).s.enemies.length, 0);
  assert.equal(createSim(cfgOf('topdown', { enemyCount: 6 })).s.enemies.length, 6);
  const t = createSim(cfgOf('topdown', { timeLimit: 15, enemyCount: 0 })); run(t, 16); assert.equal(t.s.status, 'lost'); assert.match(t.s.reason, /Time/);
  const h = createSim(cfgOf('topdown', { health: 1 })); const e = h.s.enemies[0]; h.s.player.x = e.x; h.s.player.y = e.y; stepSim(h); assert.equal(h.s.status, 'lost');
  const d = (v) => { const sim = createSim(cfgOf('topdown', { moveSpeed: v, enemyCount: 0 })); const x0 = sim.s.player.x; press(sim.input, 'right'); run(sim, 0.4); return sim.s.player.x - x0; };
  assert.ok(d(220) > d(80) * 2);
});
test('top-down: chasers close in on a standing player but patrollers stay on their route', () => {
  const dist = (beh) => { const sim = createSim(cfgOf('topdown', { enemyCount: 1, enemyBehavior: beh, enemySpeed: 60, health: 10 })); const e = sim.s.enemies[0];
    sim.s.player.x = e.x + 4 * T; sim.s.player.y = e.y; run(sim, 1.5); return Math.abs(sim.s.enemies[0].x - sim.s.player.x); };
  assert.ok(dist('chase') < dist('patrol'));
});

// ---------------------------------------------------------------- shooter
function shooterBot(sim) {
  const s = sim.s, inp = sim.input, sh = s.ship;
  press(inp, 'a'); for (const a of ['left', 'right']) release(inp, a);
  const t = s.enemies.filter((e) => e.y < sh.y).sort((a, b) => b.y - a.y)[0];
  if (t) { const dx = t.x + t.w / 2 - (sh.x + sh.w / 2); if (dx > 6) press(inp, 'right'); else if (dx < -6) press(inp, 'left'); }
}
test('shooter: a simple bot can win at default settings; rules behave', () => {
  const sim = createSim(cfgOf('shooter', { enemiesToWin: 20 }), 4); run(sim, 200, shooterBot);
  assert.equal(sim.s.status, 'won', `${sim.s.status} kills ${sim.s.kills} lives ${sim.s.lives}`);
  const idle = createSim(cfgOf('shooter', { lives: 2 }), 4); run(idle, 120); assert.equal(idle.s.status, 'lost');
});
test('shooter: autoFire, fireRate, powerUps, enemiesToWin, lives', () => {
  const bullets = (gp, hold) => { const sim = createSim(cfgOf('shooter', { enemiesToWin: 100, ...gp })); if (hold) press(sim.input, 'a'); run(sim, 1); return sim.events.filter((e) => e === 'shoot').length; };
  assert.equal(bullets({ autoFire: false }, false), 0); assert.ok(bullets({ autoFire: true }, false) >= 4);
  assert.ok(bullets({ fireRate: 12 }, true) > bullets({ fireRate: 2 }, true) * 3);
  const pu = (on) => { const sim = createSim(cfgOf('shooter', { powerUps: on, enemiesToWin: 100, lives: 9 }), 11); run(sim, 120, shooterBot); return sim.s.powerups.length + sim.events.filter((e) => e === 'power').length; };
  assert.equal(pu(false), 0);
  assert.equal(createSim(cfgOf('shooter', { lives: 6 })).s.lives, 6);
  const sp = (v) => { const sim = createSim(cfgOf('shooter', { enemySpeed: v }), 2); run(sim, 3); return Math.max(...sim.s.enemies.map((e) => e.y)); };
  assert.ok(sp(200) > sp(40));
  const ms = (v) => { const sim = createSim(cfgOf('shooter', { moveSpeed: v })); const x0 = sim.s.ship.x; press(sim.input, 'left'); run(sim, 0.4); return x0 - sim.s.ship.x; };
  assert.ok(ms(400) > ms(150) * 2);
});
test('shooter: shield absorbs one hit', () => {
  const sim = createSim(cfgOf('shooter', { lives: 3 })); sim.s.shieldT = 5;
  sim.s.enemies.push({ type: 'drone', x: sim.s.ship.x, x0: 0, y: sim.s.ship.y, w: 26, h: 26, hp: 1, t0: 0 });
  stepSim(sim); assert.equal(sim.s.lives, 3); assert.equal(sim.s.shieldT, 0);
});

// ---------------------------------------------------------------- puzzle
function solve(rows) {
  const L = parseLevel(rows); const key = (st) => st.player + ':' + st.boxes.slice().sort((a, b) => a - b).join(',');
  const start = { player: L.player, boxes: L.boxes.slice() }; const seen = new Map([[key(start), null]]); let q = [start]; const dirs = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  while (q.length) { const nq = [];
    for (const st of q) { if (isSolved(L, st.boxes)) { const out = []; let k = key(st); while (seen.get(k)) { const { from, d } = seen.get(k); out.unshift(d); k = from; } return out; }
      for (const [d, v] of Object.entries(dirs)) { const n = tryMove(L, st, ...v); if (!n) continue; const ns = { player: n.player, boxes: n.boxes }; const k = key(ns); if (!seen.has(k)) { seen.set(k, { from: key(st), d }); nq.push(ns); } } }
    q = nq; if (seen.size > 3e6) return null; }
  return null;
}
test('puzzle: every level is well-formed and provably solvable', () => {
  PUZZLES.forEach((rows, i) => {
    const L = parseLevel(rows); assert.ok(L.player != null, `level ${i + 1} has no player`); assert.equal(L.boxes.length, L.goals.size, `level ${i + 1}: boxes ≠ goals`);
    assert.ok(L.w <= 20 && L.h <= 12, `level ${i + 1} too large`);
    const sol = solve(rows); assert.ok(sol, `level ${i + 1} unsolvable`); assert.ok(sol.length <= 60, `level ${i + 1} optimal solution is ${sol.length} moves`);
    console.log(`  puzzle level ${i + 1}: shortest solution ${sol.length} moves`);
  });
});
test('puzzle: playing the solver solutions through the real game wins all levels', () => {
  const sim = createSim(cfgOf('puzzle'));
  for (let i = 0; i < PUZZLES.length; i++) {
    const sol = solve(PUZZLES[i]); assert.equal(sim.s.li, i);
    for (const d of sol) { press(sim.input, d); stepSim(sim); release(sim.input, d); stepSim(sim, 0.01); }
    assert.equal(sim.s.done || sim.s.status === 'won', true, `level ${i + 1} not solved`);
    for (let k = 0; k < 200 && sim.s.status === 'playing' && sim.s.li === i; k++) stepSim(sim, 0.01);
  }
  assert.equal(sim.s.status, 'won');
});
test('puzzle: walls block, pushes work, undo / restart / moveLimit / levels behave', () => {
  const tap = (sim, d) => { press(sim.input, d); stepSim(sim); release(sim.input, d); stepSim(sim, 0.01); };
  const sim = createSim(cfgOf('puzzle'));
  for (const d of solve(PUZZLES[0])) tap(sim, d);
  for (let k = 0; k < 100 && sim.s.li === 0; k++) stepSim(sim, 0.02);
  assert.equal(sim.s.li, 1, 'advanced to level 2');
  tap(sim, 'up'); assert.equal(sim.s.pushes, 1); assert.equal(sim.s.moves, 1);
  tap(sim, 'b'); assert.equal(sim.s.moves, 0); assert.equal(sim.s.pushes, 0);
  tap(sim, 'left'); tap(sim, 'left'); assert.equal(sim.s.moves, 2);
  tap(sim, 'left'); assert.equal(sim.s.moves, 2, 'wall blocks the player');
  tap(sim, 'c'); assert.equal(sim.s.moves, 0); assert.equal(sim.s.li, 1);
  const noUndo = createSim(cfgOf('puzzle', { undo: false })); tap(noUndo, 'right'); tap(noUndo, 'b'); assert.equal(noUndo.s.moves, 1);
  const lim = createSim(cfgOf('puzzle', { moveLimit: 3 }));
  tap(lim, 'right'); tap(lim, 'left'); assert.equal(lim.s.status, 'playing'); tap(lim, 'right'); assert.equal(lim.s.status, 'lost'); assert.match(lim.s.reason, /moves/);
  const one = createSim(cfgOf('puzzle', { levels: 1 }));
  for (const d of solve(PUZZLES[0])) tap(one, d);
  for (let k = 0; k < 100 && one.s.status === 'playing'; k++) stepSim(one, 0.02);
  assert.equal(one.s.status, 'won');
  const five = createSim(cfgOf('puzzle', { levels: 5 })); for (const d of solve(PUZZLES[0])) tap(five, d);
  for (let k = 0; k < 100 && five.s.li === 0; k++) stepSim(five, 0.02);
  assert.equal(five.s.status, 'playing'); assert.equal(five.s.li, 1);
});

// ---------------------------------------------------------------- determinism / robustness
test('same config + seed gives identical simulations', () => {
  for (const t of TEMPLATE_LIST) {
    const run1 = () => { const sim = createSim(createDefaultConfig(t.id), 42); press(sim.input, 'right'); run(sim, 5); return JSON.stringify([sim.s.score, sim.time]); };
    assert.equal(run1(), run1(), t.id);
  }
});
test('no template throws or produces NaN with random inputs at extreme settings', () => {
  for (const t of TEMPLATE_LIST) for (const extreme of ['min', 'max']) {
    const cfg = createDefaultConfig(t.id);
    for (const e of t.schema) if (e.type === 'range') cfg.gameplay[e.path.split('.')[1]] = extreme === 'min' ? e.min : e.max;
    const r = sanitizeConfig(cfg); assert.ok(r.ok);
    const sim = createSim(r.config, 3); let seed = 1;
    for (let i = 0; i < 120 * 20 && sim.s.status === 'playing'; i++) {
      if (i % 30 === 0) for (const a of ['left', 'right', 'up', 'down', 'a', 'b']) { seed = (seed * 16807) % 2147483647; if (seed % 3 === 0) press(sim.input, a); else release(sim.input, a); }
      stepSim(sim);
    }
    const bad = JSON.stringify(sim.s, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? '__BAD__' : (k === 'cfg' || k === 'rng' ? undefined : v)));
    assert.ok(!bad.includes('__BAD__'), `${t.id} ${extreme}: non-finite number in state`);
  }
});
