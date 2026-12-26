import { SIZE } from './model.js';

const EPS = 0.00001;
const overlaps = (a, b) => a.x < b.x + b.w - EPS && a.x + a.w > b.x + EPS
  && a.y < b.y + b.h - EPS && a.y + a.h > b.y + EPS
  && a.z < b.z + b.d - EPS && a.z + a.d > b.z + EPS;
const blockBox = b => ({ ...b, w: 1, h: 1, d: 1 });
const actor = e => ({ id: e.id, x: e.x + .15, y: e.y, z: e.z + .15, w: .7, h: .85, d: .7, vy: 0, grounded: false });
const platformBox = p => ({ ...p, w: 2, h: .3, d: 1 });

export function startLevel(level) {
  const plane = level.planes[level.mode];
  const player = plane.entities.find(e => e.type === 'player');
  return {
    mode: level.mode, time: 0, status: player ? 'playing' : 'missing-player',
    player: player ? actor(player) : null,
    enemies: plane.entities.filter(e => e.type === 'enemy').map(e => ({ ...actor(e), homeX: e.x + .15, direction: 1 })),
    platforms: plane.entities.filter(e => e.type === 'platform').map(e => ({ id: e.id, x: e.x, homeX: e.x, y: e.y + .65, z: e.z })),
    collected: [],
  };
}

function moveAxis(body, axis, amount, solids, size) {
  if (!amount) return false;
  const dimension = { x: 'w', y: 'h', z: 'd' }[axis];
  body[axis] += amount;
  let hit = false;
  for (const solid of solids) {
    if (!overlaps(body, solid)) continue;
    body[axis] = amount > 0 ? Math.min(body[axis], solid[axis] - body[dimension]) : Math.max(body[axis], solid[axis] + solid[dimension]);
    hit = true;
  }
  if (axis !== 'y') {
    const max = size[axis === 'x' ? 'width' : 'depth'] - body[dimension];
    const bounded = Math.max(0, Math.min(max, body[axis]));
    if (bounded !== body[axis]) hit = true;
    body[axis] = bounded;
  } else if (body.y + body.h > size.height + 2 && amount > 0) {
    body.y = size.height + 2 - body.h; hit = true;
  }
  return hit;
}
function fall(body, solids, size, dt) {
  body.vy = Math.max(-12, body.vy - 20 * dt);
  const descending = body.vy < 0;
  const hit = moveAxis(body, 'y', body.vy * dt, solids, size);
  body.grounded = hit && descending;
  if (hit) body.vy = 0;
}
const entityBox = e => ({ x: e.x + .12, y: e.y, z: e.z + .12, w: .76, h: .9, d: .76 });

export function stepLevel(level, state, keys, seconds) {
  if (state.status !== 'playing') return state;
  const dt = Math.max(0, Math.min(.04, seconds));
  if (!dt) return state;
  const plane = level.planes[state.mode], size = SIZE[state.mode];
  const blocks = plane.blocks.map(blockBox);
  const next = { ...state, time: state.time + dt, player: { ...state.player },
    enemies: state.enemies.map(e => ({ ...e })), platforms: state.platforms.map(p => ({ ...p })), collected: [...state.collected] };
  let player = next.player;
  for (const p of next.platforms) {
    const oldX = p.x;
    const proposed = Math.max(0, Math.min(size.width - 2, p.homeX + Math.sin(next.time * 1.8) * 2));
    const candidate = platformBox({ ...p, x: proposed });
    if (!blocks.some(b => overlaps(candidate, b))) p.x = proposed;
    const riding = Math.abs(player.y - (p.y + .3)) < .055 && player.x < oldX + 2 && player.x + player.w > oldX
      && player.z < p.z + 1 && player.z + player.d > p.z;
    if (riding) moveAxis(player, 'x', p.x - oldX, blocks, size);
  }
  const solids = [...blocks, ...next.platforms.map(platformBox)];
  const down = (...names) => names.some(k => keys.has(k));
  let dx = Number(down('ArrowRight', 'KeyD', 'right')) - Number(down('ArrowLeft', 'KeyA', 'left'));
  let dz = state.mode === '3d' ? Number(down('ArrowDown', 'KeyS', 'down')) - Number(down('ArrowUp', 'KeyW', 'up')) : 0;
  const length = Math.hypot(dx, dz) || 1;
  dx /= length; dz /= length;
  if (player.grounded && down('Space', 'jump') || player.grounded && state.mode === '2d' && down('ArrowUp', 'KeyW', 'up')) {
    player.vy = 7.2; player.grounded = false;
  }
  moveAxis(player, 'x', dx * plane.speed * dt, solids, size);
  if (state.mode === '3d') moveAxis(player, 'z', dz * plane.speed * dt, solids, size);
  fall(player, solids, size, dt);
  for (const enemy of next.enemies) {
    const near = Math.abs(player.x - enemy.x) < 4 && Math.abs(player.y - enemy.y) < 2
      && (state.mode === '2d' || Math.abs(player.z - enemy.z) < 4);
    if (near && Math.abs(player.x - enemy.x) > .1) enemy.direction = Math.sign(player.x - enemy.x);
    const hit = moveAxis(enemy, 'x', enemy.direction * 1.5 * dt, solids, size);
    if (hit || !near && Math.abs(enemy.x - enemy.homeX) > 2) enemy.direction *= -1;
    if (near && state.mode === '3d' && Math.abs(player.z - enemy.z) > .2)
      moveAxis(enemy, 'z', Math.sign(player.z - enemy.z) * 1.1 * dt, solids, size);
    fall(enemy, solids, size, dt);
  }
  next.enemies = next.enemies.filter(e => e.y > -2);
  for (const e of plane.entities) {
    if (e.type === 'quest' && !next.collected.includes(e.id) && overlaps(player, entityBox(e))) next.collected.push(e.id);
  }
  const quests = plane.entities.filter(e => e.type === 'quest').length;
  const door = plane.entities.find(e => e.type === 'door');
  if (player.y < -2 || next.enemies.some(e => overlaps(player, e))) next.status = 'lost';
  else if (door && next.collected.length === quests && overlaps(player, entityBox(door))) next.status = 'won';
  return next;
}
