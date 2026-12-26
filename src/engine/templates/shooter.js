import { clamp, overlap, mulberry32, W, H } from '../util.js';
import { drawBackground, drawCharacter, shade } from '../draw.js';

const SW = 30, SH = 30;

function killEnemy(s, e) {
  e.dead = true; s.kills++; s.score += e.type === 'tank' ? 30 : 10; s.sfx.push('boom');
  s.fx.push({ x: e.x + e.w / 2, y: e.y + e.h / 2, t: 0 });
  if (s.cfg.gameplay.powerUps && s.rng() < 0.14) s.powerups.push({ x: e.x + e.w / 2 - 10, y: e.y, w: 20, h: 20, type: s.rng() < 0.5 ? 'rapid' : 'shield' });
}

export default {
  id: 'shooter',
  name: 'Space Shooter',
  description: 'Blast waves of enemies, grab power-ups and survive to clear the sector.',
  difficulty: 'Action',
  controls: [['Move', '← → ↑ ↓ or WASD (or drag)'], ['Fire', 'Space (hold)'], ['Pause', 'P or Esc']],
  touch: [{ action: 'left', label: '◀', aria: 'Move left' }, { action: 'right', label: '▶', aria: 'Move right' }, { action: 'up', label: '▲', aria: 'Move up' }, { action: 'down', label: '▼', aria: 'Move down' }, { action: 'a', label: 'Fire', aria: 'Fire' }],
  defaultBackground: { type: 'stars', color1: '#0b1020', color2: '#e2e8f0' },
  defaultColors: { solid: '#334155', accent: '#38bdf8', danger: '#f43f5e' },
  defaults: { lives: 3, moveSpeed: 260, fireRate: 5, bulletSpeed: 520, enemySpeed: 90, spawnRate: 1.2, enemiesToWin: 30, autoFire: false, powerUps: true },
  schema: [
    { path: 'gameplay.lives', label: 'Lives', type: 'range', section: 'Gameplay', min: 1, max: 9, step: 1 },
    { path: 'gameplay.moveSpeed', label: 'Ship speed', type: 'range', section: 'Gameplay', min: 150, max: 400, step: 10, unit: 'px/s' },
    { path: 'gameplay.fireRate', label: 'Fire rate', type: 'range', section: 'Gameplay', min: 2, max: 12, step: 1, unit: 'shots/s' },
    { path: 'gameplay.bulletSpeed', label: 'Bullet speed', type: 'range', section: 'Gameplay', min: 300, max: 700, step: 20, unit: 'px/s' },
    { path: 'gameplay.enemySpeed', label: 'Enemy speed', type: 'range', section: 'Gameplay', min: 40, max: 200, step: 10, unit: 'px/s' },
    { path: 'gameplay.spawnRate', label: 'Enemy spawn rate', type: 'range', section: 'Gameplay', min: 0.5, max: 3, step: 0.1, unit: '/s' },
    { path: 'gameplay.enemiesToWin', label: 'Enemies to defeat', type: 'range', section: 'Gameplay', min: 5, max: 100, step: 5 },
    { path: 'gameplay.autoFire', label: 'Auto-fire', type: 'toggle', section: 'Gameplay' },
    { path: 'gameplay.powerUps', label: 'Power-ups (rapid fire, shield)', type: 'toggle', section: 'Gameplay' },
  ],

  init(cfg, { seed = 1 } = {}) {
    const g = cfg.gameplay;
    return {
      cfg, rng: mulberry32(seed), t: 0, ship: { x: W / 2 - SW / 2, y: H - 70, w: SW, h: SH }, bullets: [], enemies: [], powerups: [], fx: [],
      lives: g.lives, kills: 0, score: 0, fireCd: 0, spawnIn: 0.8, rapidT: 0, shieldT: 0, invuln: 0, status: 'playing', reason: '', sfx: [],
    };
  },

  update(s, input, dt) {
    if (s.status !== 'playing') return;
    const g = s.cfg.gameplay, ship = s.ship;
    s.t += dt; s.invuln = Math.max(0, s.invuln - dt); s.rapidT = Math.max(0, s.rapidT - dt); s.shieldT = Math.max(0, s.shieldT - dt);

    let dx = (input.down.has('right') ? 1 : 0) - (input.down.has('left') ? 1 : 0);
    let dy = (input.down.has('down') ? 1 : 0) - (input.down.has('up') ? 1 : 0);
    if (input.pointer && input.pointer.down) {
      const tx = input.pointer.x - ship.w / 2, ty = input.pointer.y - ship.h * 1.5;
      dx = clamp((tx - ship.x) / 12, -1, 1); dy = clamp((ty - ship.y) / 12, -1, 1);
    }
    ship.x = clamp(ship.x + dx * g.moveSpeed * dt, 0, W - ship.w);
    ship.y = clamp(ship.y + dy * g.moveSpeed * dt, H * 0.45, H - ship.h - 8);

    s.fireCd -= dt;
    if ((input.down.has('a') || g.autoFire || (input.pointer && input.pointer.down)) && s.fireCd <= 0) {
      s.bullets.push({ x: ship.x + ship.w / 2 - 2, y: ship.y - 6, w: 4, h: 12 });
      s.fireCd = 1 / (g.fireRate * (s.rapidT > 0 ? 2 : 1)); s.sfx.push('shoot');
    }
    for (const b of s.bullets) b.y -= g.bulletSpeed * dt;
    s.bullets = s.bullets.filter((b) => b.y > -20);

    s.spawnIn -= dt;
    if (s.spawnIn <= 0) {
      const r = s.rng(), type = r < 0.55 ? 'drone' : r < 0.85 ? 'zigzag' : 'tank';
      const w = type === 'tank' ? 38 : 26;
      const x0 = 30 + s.rng() * (W - 60 - w);
      s.enemies.push({ type, x: x0, x0, y: -w, w, h: w, hp: type === 'tank' ? 3 : 1, t0: s.t });
      s.spawnIn = (1 / g.spawnRate) * (0.7 + s.rng() * 0.6);
    }
    for (const e of s.enemies) {
      const sp = e.type === 'tank' ? g.enemySpeed * 0.5 : e.type === 'zigzag' ? g.enemySpeed * 0.8 : g.enemySpeed;
      e.y += sp * dt;
      if (e.type === 'zigzag') e.x = clamp(e.x0 + Math.sin((s.t - e.t0) * 3) * 60, 0, W - e.w);
    }
    for (const b of s.bullets) for (const e of s.enemies) {
      if (!b.dead && !e.dead && overlap(b, e)) { b.dead = true; e.hp--; if (e.hp <= 0) killEnemy(s, e); else s.sfx.push('hit'); }
    }
    for (const e of s.enemies) {
      if (e.dead || !overlap(ship, { x: e.x + 3, y: e.y + 3, w: e.w - 6, h: e.h - 6 })) continue;
      if (s.shieldT > 0) { s.shieldT = 0; killEnemy(s, e); }
      else if (s.invuln <= 0) {
        e.dead = true; s.lives--; s.invuln = 1.5; s.sfx.push('hit');
        if (s.lives <= 0) { s.status = 'lost'; s.reason = 'Ship destroyed'; s.sfx.push('lose'); return; }
      }
    }
    for (const pu of s.powerups) {
      pu.y += 70 * dt;
      if (overlap(ship, pu)) { pu.dead = true; s.sfx.push('power'); if (pu.type === 'rapid') s.rapidT = 6; else s.shieldT = 8; }
    }
    s.bullets = s.bullets.filter((b) => !b.dead);
    s.enemies = s.enemies.filter((e) => !e.dead && e.y < H + 40);
    s.powerups = s.powerups.filter((p) => !p.dead && p.y < H + 20);
    for (const f of s.fx) f.t += dt;
    s.fx = s.fx.filter((f) => f.t < 0.35);
    if (s.kills >= g.enemiesToWin) { s.status = 'won'; s.reason = 'Sector cleared'; s.sfx.push('win'); }
  },

  render(s, ctx) {
    const a = s.cfg.appearance, ship = s.ship;
    drawBackground(ctx, a.background, s.t * 60);
    ctx.fillStyle = a.colors.accent;
    for (const b of s.bullets) ctx.fillRect(b.x, b.y, b.w, b.h);
    for (const e of s.enemies) {
      ctx.fillStyle = e.type === 'tank' ? shade(a.colors.danger, -0.3) : a.colors.danger;
      ctx.beginPath();
      if (e.type === 'zigzag') { ctx.moveTo(e.x + e.w / 2, e.y + e.h); ctx.lineTo(e.x, e.y); ctx.lineTo(e.x + e.w, e.y); ctx.closePath(); }
      else ctx.roundRect ? ctx.roundRect(e.x, e.y, e.w, e.h, e.type === 'tank' ? 6 : 12) : ctx.rect(e.x, e.y, e.w, e.h);
      ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(e.x + e.w * 0.25, e.y + e.h * 0.3, 4, 4); ctx.fillRect(e.x + e.w * 0.65, e.y + e.h * 0.3, 4, 4);
      if (e.type === 'tank') { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(e.x, e.y - 5, (e.w * e.hp) / 3, 3); }
    }
    for (const pu of s.powerups) {
      ctx.fillStyle = pu.type === 'rapid' ? '#facc15' : '#4ade80';
      ctx.beginPath(); ctx.arc(pu.x + 10, pu.y + 10, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111'; ctx.font = '700 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText(pu.type === 'rapid' ? 'R' : 'S', pu.x + 10, pu.y + 14);
    }
    for (const f of s.fx) { ctx.strokeStyle = '#fff'; ctx.globalAlpha = 1 - f.t / 0.35; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(f.x, f.y, 6 + f.t * 70, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
    if (s.invuln <= 0 || Math.floor(s.t * 14) % 2 === 0) drawCharacter(ctx, a.character, ship.x, ship.y, ship.w, ship.h, 0);
    if (s.shieldT > 0) { ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(ship.x + ship.w / 2, ship.y + ship.h / 2, 26, 0, Math.PI * 2); ctx.stroke(); }
  },

  hud(s) {
    const g = s.cfg.gameplay;
    const fx = [s.rapidT > 0 ? `Rapid ${Math.ceil(s.rapidT)}s` : '', s.shieldT > 0 ? `Shield ${Math.ceil(s.shieldT)}s` : ''].filter(Boolean).join('  ');
    return { left: `Lives ${s.lives}   Defeated ${s.kills}/${g.enemiesToWin}`, right: `Score ${s.score}`, center: fx };
  },
};
