// Browser runtime: canvas + touch controls + game states (title → playing → paused → over).
// The exported ZIP game uses this exact file, so editor preview and export cannot drift apart.
import { sanitizeConfig } from './config.js';
import { createSim, stepSim, STEP } from './core.js';
import { attachInput, press, release, createInputState } from './input.js';
import { createSfx } from './sfx.js';
import { drawText, wrapText } from './draw.js';
import { W, H } from './util.js';

const CSS = `
.wg-root{display:flex;flex-direction:column;gap:8px;width:100%;max-width:960px;margin:0 auto;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;touch-action:manipulation}
.wg-canvas{display:block;width:100%;height:auto;aspect-ratio:${W}/${H};background:#000;border-radius:10px;outline:none;touch-action:none}
.wg-canvas:focus-visible{box-shadow:0 0 0 3px #f5a524}
.wg-touch{display:none;flex-wrap:wrap;gap:8px;justify-content:center}
.wg-touch.on{display:flex}
.wg-btn{min-width:64px;min-height:56px;padding:0 14px;border-radius:12px;border:2px solid rgba(255,255,255,.25);background:#1f2937;color:#fff;font:700 18px system-ui,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none;cursor:pointer}
.wg-btn:active,.wg-btn.held{background:#f5a524;color:#111}
.wg-bar{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px;color:#9ca3af}
.wg-bar button{font:600 13px system-ui,sans-serif;padding:6px 12px;border-radius:8px;border:1px solid #4b5563;background:#111827;color:#e5e7eb;cursor:pointer}
@media (pointer:coarse){.wg-touch.auto{display:flex}}
`;

export function createGame(container, rawConfig, opts = {}) {
  const res = sanitizeConfig(rawConfig);
  if (!res.ok) throw new Error(res.error);
  let cfg = res.config;
  const doc = container.ownerDocument;
  const root = doc.createElement('div'); root.className = 'wg-root';
  const style = doc.createElement('style'); style.textContent = CSS; root.appendChild(style);
  const canvas = doc.createElement('canvas'); canvas.className = 'wg-canvas'; canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');
  const k = Math.min(2, Math.max(1, Math.ceil(window.devicePixelRatio || 1)));
  canvas.width = W * k; canvas.height = H * k;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(k, 0, 0, k, 0, 0);
  root.appendChild(canvas);
  const touch = doc.createElement('div'); touch.className = 'wg-touch ' + (opts.touchControls === 'off' ? '' : opts.touchControls === 'on' ? 'on' : 'auto');
  root.appendChild(touch);
  const bar = doc.createElement('div'); bar.className = 'wg-bar';
  const hint = doc.createElement('span'); const pauseBtn = doc.createElement('button'); pauseBtn.type = 'button'; pauseBtn.textContent = 'Pause';
  bar.append(hint, pauseBtn); root.appendChild(bar);
  container.appendChild(root);

  let api = null;
  const input = createInputState();
  let sim, sfx, state = 'title', raf = 0, last = 0, acc = 0, overAt = 0, destroyed = false, seed = opts.seed ?? ((Date.now() & 0xffff) + 1);
  const detach = [];

  const setup = () => {
    sim = createSim(cfg, seed, input);
    if (sfx) sfx.destroy();
    sfx = createSfx(cfg.sound);
    state = 'title'; acc = 0;
    hint.textContent = sim.tpl.controls.map(([a, b]) => `${a}: ${b}`).join('  ·  ');
    touch.textContent = '';
    for (const b of sim.tpl.touch) {
      const btn = doc.createElement('button'); btn.type = 'button'; btn.className = 'wg-btn'; btn.textContent = b.label; btn.setAttribute('aria-label', b.aria);
      btn.addEventListener('pointerdown', (e) => { e.preventDefault(); press(input, b.action); btn.classList.add('held'); try { btn.setPointerCapture(e.pointerId); } catch { /* ignore */ } });
      const up = () => { release(input, b.action); btn.classList.remove('held'); };
      btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up); btn.addEventListener('lostpointercapture', up);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
      touch.appendChild(btn);
    }
    canvas.setAttribute('aria-label', `${cfg.title}. ${cfg.description} Controls: ${sim.tpl.controls.map(([a, b]) => `${a} ${b}`).join(', ')}.`);
    pauseBtn.textContent = 'Pause';
    notify();
  };

  const notify = () => {
    canvas.dataset.state = state; canvas.dataset.status = sim.s.status; canvas.dataset.template = cfg.template;
    if (opts.onStateChange && api) opts.onStateChange(state, api.getStats());
  };
  const begin = () => { input.down.clear(); input.pressed.clear(); state = 'playing'; last = 0; acc = 0; sfx.play('start'); pauseBtn.textContent = 'Pause'; notify(); };
  const restart = () => { seed = (seed * 1103515245 + 12345) & 0xffff || 1; setup(); begin(); };
  const pause = () => { if (state === 'playing') { state = 'paused'; input.down.clear(); pauseBtn.textContent = 'Resume'; notify(); } };
  const resume = () => { if (state === 'paused') { state = 'playing'; last = 0; pauseBtn.textContent = 'Pause'; notify(); } };

  const onKey = (code) => {
    if (code === 'Enter' || code === 'Space') {
      if (state === 'title') { begin(); return true; }
      if (state === 'paused') { resume(); return true; }
      if (state === 'over' && performance.now() - overAt > 500) { restart(); return true; }
    }
    if (code === 'KeyP' || code === 'Escape') { if (state === 'playing') pause(); else if (state === 'paused') resume(); return true; }
    return false;
  };
  const onPointerDown = () => {
    if (state === 'title') begin(); else if (state === 'paused') resume(); else if (state === 'over' && performance.now() - overAt > 500) restart();
  };

  setup();
  detach.push(attachInput(canvas, input, { onKey, onPointerDown }));
  pauseBtn.addEventListener('click', () => { if (state === 'playing') pause(); else if (state === 'paused') resume(); else if (state === 'title') begin(); else restart(); canvas.focus(); });
  const onFocusOut = (e) => { if (state === 'playing' && !root.contains(e.relatedTarget)) pause(); };
  root.addEventListener('focusout', onFocusOut);
  const onVis = () => { if (doc.hidden) pause(); };
  doc.addEventListener('visibilitychange', onVis);

  function overlay(title, lines, foot) {
    ctx.fillStyle = 'rgba(8,10,20,.78)'; ctx.fillRect(0, 0, W, H);
    drawText(ctx, title, W / 2, 110, { size: 34, align: 'center', shadow: true });
    let y = 150;
    ctx.font = '500 15px system-ui, sans-serif';
    for (const ln of lines) for (const w of wrapText(ctx, ln, 520, '500 15px system-ui, sans-serif')) { drawText(ctx, w, W / 2, y, { size: 15, weight: 500, align: 'center', color: '#d1d5db' }); y += 22; }
    if (foot) drawText(ctx, foot, W / 2, Math.max(y + 34, 330), { size: 17, align: 'center', color: '#f5a524' });
  }

  function draw() {
    const s = sim.s;
    sim.tpl.render(s, ctx);
    const h = sim.tpl.hud(s);
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, W, 28);
    drawText(ctx, h.left || '', 10, 19, { size: 14 });
    drawText(ctx, h.right || '', W - 10, 19, { size: 14, align: 'right' });
    if (h.center) drawText(ctx, h.center, W / 2, 56, { size: 15, align: 'center', shadow: true });
    if (state === 'title') overlay(cfg.title, [cfg.description, '', ...sim.tpl.controls.map(([a, b]) => `${a}: ${b}`)], 'Press Enter or tap to start');
    else if (state === 'paused') overlay('Paused', [], 'Press P, Esc or tap to resume');
    else if (state === 'over') overlay(s.status === 'won' ? 'You win!' : 'Game over', [s.reason, `Score: ${s.score}`], 'Press Enter or tap to play again');
  }

  function frame(now) {
    if (destroyed) return;
    raf = requestAnimationFrame(frame);
    if (state === 'playing') {
      if (!last) last = now;
      acc += Math.min(0.1, (now - last) / 1000); last = now;
      while (acc >= STEP && state === 'playing') {
        stepSim(sim);
        acc -= STEP;
        if (sim.events.length) { for (const e of sim.events) sfx.play(e); sim.events.length = 0; }
        if (sim.s.status !== 'playing') { state = 'over'; overAt = performance.now(); pauseBtn.textContent = 'Play again'; notify(); }
      }
    }
    draw();
  }
  raf = requestAnimationFrame(frame);

  api = {
    canvas, root,
    focus: () => canvas.focus(),
    start: () => { if (state === 'title') begin(); },
    pause, resume, restart,
    getState: () => state,
    getStats: () => ({ state, status: sim.s.status, score: sim.s.score, reason: sim.s.reason, hud: sim.tpl.hud(sim.s), time: sim.time }),
    setConfig(next) {
      const r = sanitizeConfig(next);
      if (!r.ok) throw new Error(r.error);
      cfg = r.config; setup();
    },
    destroy() {
      destroyed = true; cancelAnimationFrame(raf);
      detach.forEach((d) => d()); root.removeEventListener('focusout', onFocusOut); doc.removeEventListener('visibilitychange', onVis);
      if (sfx) sfx.destroy(); root.remove();
    },
  };
  return api;
}
