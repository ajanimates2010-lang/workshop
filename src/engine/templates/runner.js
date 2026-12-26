import { clamp, overlap, mulberry32, W, H } from '../util.js';
import { drawBackground, drawCharacter, drawCoin, shade } from '../draw.js';

const GROUND = 340, PX = 96, PW = 28, STAND = 40, DUCK = 22, G = 2400;
const jumpVel = (g) => Math.sqrt(2 * G * g.jumpHeight);
const airtime = (g) => (2 * jumpVel(g)) / G;

function spawn(s) {
  const g = s.cfg.gameplay, rng = s.rng;
  const flyer = g.flyers && s.sinceFlyer > 1 && rng() < 0.3;
  const x = W + 40;
  let width;
  if (flyer) { s.obstacles.push({ type: 'flyer', x, y: GROUND - 40, w: 34, h: 14 }); width = 34; s.sinceFlyer = 0; }
  else {
    const h = 24 + Math.floor(rng() * (Math.min(48, g.jumpHeight * 0.6) - 24 + 1));
    width = 24 + Math.floor(rng() * 21);
    s.obstacles.push({ type: 'block', x, y: GROUND - h, w: width, h });
    if (g.coins && rng() < 0.7) for (let i = -1; i <= 1; i++) s.coins.push({ x: x + width / 2 + i * 26, y: GROUND - h - 36 - (1 - Math.abs(i)) * 8, got: false });
  }
  s.sinceFlyer++;
  const sp = Math.min(g.maxSpeed, s.speed + g.acceleration * 2);
  const minGap = sp * airtime(g) + PW + 70;
  s.spawnIn = width + minGap * (1.15 + (5 - g.density) * 0.35) + rng() * 60;
}

export default {
  id: 'runner',
  name: 'Endless Runner',
  description: 'Jump over blocks, duck under flyers and keep running as the speed ramps up.',
  difficulty: 'Quick to tune',
  controls: [['Jump', '↑, W or Space'], ['Duck', '↓ or S (hold)'], ['Pause', 'P or Esc']],
  touch: [{ action: 'a', label: 'Jump', aria: 'Jump' }, { action: 'down', label: 'Duck', aria: 'Duck' }],
  defaultBackground: { type: 'gradient', color1: '#312e81', color2: '#f472b6' },
  defaultColors: { solid: '#1e1b4b', accent: '#fde047', danger: '#fb7185' },
  defaults: { lives: 3, startSpeed: 240, maxSpeed: 420, acceleration: 10, jumpHeight: 100, density: 3, flyers: true, coins: true, goalDistance: 0 },
  schema: [
    { path: 'gameplay.lives', label: 'Lives', type: 'range', section: 'Gameplay', min: 1, max: 5, step: 1 },
    { path: 'gameplay.startSpeed', label: 'Starting speed', type: 'range', section: 'Gameplay', min: 160, max: 400, step: 10, unit: 'px/s' },
    { path: 'gameplay.maxSpeed', label: 'Top speed', type: 'range', section: 'Gameplay', min: 200, max: 520, step: 10, unit: 'px/s', help: 'Never lower than the starting speed.' },
    { path: 'gameplay.acceleration', label: 'Speed-up', type: 'range', section: 'Gameplay', min: 0, max: 30, step: 1, unit: 'px/s²' },
    { path: 'gameplay.jumpHeight', label: 'Jump height', type: 'range', section: 'Gameplay', min: 70, max: 150, step: 5, unit: 'px' },
    { path: 'gameplay.density', label: 'Obstacle density', type: 'range', section: 'Gameplay', min: 1, max: 5, step: 1, help: 'Gaps always stay jumpable.' },
    { path: 'gameplay.flyers', label: 'Flying obstacles (duck)', type: 'toggle', section: 'Gameplay' },
    { path: 'gameplay.coins', label: 'Coins', type: 'toggle', section: 'Gameplay' },
    { path: 'gameplay.goalDistance', label: 'Goal distance', type: 'range', section: 'Gameplay', min: 0, max: 1000, step: 50, unit: 'm', help: '0 = endless.' },
  ],
  normalize(cfg, warn) {
    const g = cfg.gameplay;
    if (g.maxSpeed < g.startSpeed) { warn('Top speed was below starting speed; raised to match.'); g.maxSpeed = g.startSpeed; }
  },

  init(cfg, { seed = 1 } = {}) {
    const g = cfg.gameplay;
    const s = {
      cfg, rng: mulberry32(seed), t: 0, dist: 0, speed: g.startSpeed, lives: g.lives, invuln: 0, status: 'playing', reason: '', sfx: [],
      p: { y: GROUND - STAND, vy: 0, onGround: true, ducking: false }, obstacles: [], coins: [], spawnIn: 360, sinceFlyer: 0, collected: 0, score: 0,
    };
    return s;
  },

  update(s, input, dt) {
    if (s.status !== 'playing') return;
    const g = s.cfg.gameplay, p = s.p;
    s.t += dt; s.invuln = Math.max(0, s.invuln - dt);
    s.speed = Math.min(g.maxSpeed, s.speed + g.acceleration * dt);
    const dx = s.speed * dt;
    s.dist += dx;

    p.ducking = p.onGround && input.down.has('down');
    const h = p.ducking ? DUCK : STAND;
    if (p.onGround) p.y = GROUND - h; // keep the feet on the ground when ducking / standing up
    if (p.onGround && (input.pressed.has('up') || input.pressed.has('a') || input.down.has('up') || input.down.has('a')) && !p.ducking) { p.vy = -jumpVel(g); p.onGround = false; s.sfx.push('jump'); }
    p.vy += G * dt;
    p.y += p.vy * dt;
    if (p.y + h >= GROUND && p.vy >= 0) { p.y = GROUND - h; p.vy = 0; p.onGround = true; }
    else if (p.y + h < GROUND) p.onGround = false;

    s.spawnIn -= dx;
    if (s.spawnIn <= 0) spawn(s);
    for (const o of s.obstacles) o.x -= dx;
    for (const c of s.coins) c.x -= dx;
    s.obstacles = s.obstacles.filter((o) => o.x + o.w > -20);
    s.coins = s.coins.filter((c) => c.x > -20 && !c.got);

    const box = { x: PX + 3, y: p.y + 2, w: PW - 6, h: h - 2 };
    for (const c of s.coins) if (!c.got && Math.abs(c.x - (PX + PW / 2)) < 18 && c.y > box.y - 10 && c.y < box.y + box.h + 10) { c.got = true; s.collected++; s.sfx.push('coin'); }
    if (s.invuln <= 0) {
      for (const o of s.obstacles) {
        if (overlap(box, o)) {
          s.lives--; s.invuln = 1.5; s.sfx.push('hit');
          if (s.lives <= 0) { s.status = 'lost'; s.reason = 'Out of lives'; s.sfx.push('lose'); }
          break;
        }
      }
    }
    s.score = Math.floor(s.dist / 32) + s.collected * 10;
    if (g.goalDistance > 0 && s.dist / 32 >= g.goalDistance) { s.status = 'won'; s.reason = `Ran ${g.goalDistance} m`; s.sfx.push('win'); }
  },

  render(s, ctx) {
    const a = s.cfg.appearance, p = s.p, h = p.ducking ? DUCK : STAND;
    drawBackground(ctx, a.background, s.dist);
    ctx.fillStyle = a.colors.solid; ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = shade(a.colors.solid, 0.3); ctx.fillRect(0, GROUND, W, 4);
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    for (let x = -(s.dist % 64); x < W; x += 64) ctx.fillRect(x, GROUND + 22, 32, 4);
    for (const o of s.obstacles) {
      ctx.fillStyle = a.colors.danger;
      if (o.type === 'block') { ctx.fillRect(o.x, o.y, o.w, o.h); ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(o.x, o.y + o.h - 5, o.w, 5); }
      else {
        const flap = Math.floor(s.t * 10) % 2 ? 6 : -2;
        ctx.beginPath(); ctx.ellipse(o.x + o.w / 2, o.y + o.h / 2, o.w / 2, o.h / 2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(o.x + 8, o.y + 4); ctx.lineTo(o.x + 17, o.y - 10 + flap); ctx.lineTo(o.x + 26, o.y + 4); ctx.fill();
      }
    }
    for (const c of s.coins) if (!c.got) drawCoin(ctx, c.x, c.y, a.colors.accent, s.t);
    if (s.invuln <= 0 || Math.floor(s.t * 14) % 2 === 0) drawCharacter(ctx, a.character, PX, p.y, PW, h, 1);
  },

  hud(s) {
    const g = s.cfg.gameplay;
    return { left: `Lives ${s.lives}   Coins ${s.collected}`, right: `${Math.floor(s.dist / 32)} m${g.goalDistance ? ' / ' + g.goalDistance : ''}   Score ${s.score}` };
  },
};
