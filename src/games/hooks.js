import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../components/ThemeContext.jsx';

const KEYMAP = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right',
};
export const keyToDir = (e) => KEYMAP[e.key];

/** Window key handler. Ignores typing in form fields; Space/Enter are left to focused buttons. */
export function useKeys(handler, enabled = true) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (e) => {
      const t = e.target, tag = t?.tagName;
      if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (tag === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
      ref.current(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}

export function useKeyUp(handler) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const f = (e) => ref.current(e);
    window.addEventListener('keyup', f);
    return () => window.removeEventListener('keyup', f);
  }, []);
}

/** Swipe detection on an element ref (touch/pen/mouse drag). */
export function useSwipe(elRef, onSwipe, threshold = 24) {
  const cb = useRef(onSwipe);
  cb.current = onSwipe;
  useEffect(() => {
    const el = elRef.current;
    if (!el) return undefined;
    let start = null;
    const down = (e) => { start = { x: e.clientX, y: e.clientY, id: e.pointerId }; };
    const up = (e) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      start = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return;
      cb.current(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    };
    const cancel = () => { start = null; };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', cancel);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', cancel);
    };
  }, [elRef, threshold]);
}

/** requestAnimationFrame loop; cb(dtSeconds). Stops when `running` is false or on unmount. */
export function useRaf(cb, running) {
  const ref = useRef(cb);
  ref.current = cb;
  useEffect(() => {
    if (!running) return undefined;
    let id, last = performance.now();
    const tick = (now) => {
      const dt = (now - last) / 1000;
      last = now;
      ref.current(dt);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [running]);
}

/** Calls onHide when the tab becomes hidden so games can auto-pause. */
export function useAutoPause(onHide) {
  const ref = useRef(onHide);
  ref.current = onHide;
  useEffect(() => {
    const f = () => { if (document.hidden) ref.current(); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
}

/** Theme-aware colours for canvas drawing. */
export function useCanvasColors() {
  const { theme } = useTheme();
  const [c, setC] = useState({});
  useEffect(() => {
    const cs = getComputedStyle(document.documentElement);
    const g = (n) => cs.getPropertyValue(n).trim();
    setC({ bg: g('--bg-2'), surface: g('--surface'), surface2: g('--surface-2'), border: g('--border'), text: g('--text'), muted: g('--muted'), bored: g('--bored'), brand: g('--brand'), productive: g('--productive'), developers: g('--developers') });
  }, [theme]);
  return c;
}

export const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
