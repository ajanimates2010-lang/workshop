// Input state shared by the runtime (keyboard, pointer, touch buttons) and by headless tests (plain Sets).
import { W, H } from './util.js';

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'a', KeyZ: 'b', KeyR: 'c',
};
export const ACTIONS = ['left', 'right', 'up', 'down', 'a', 'b', 'c'];

export function createInputState() {
  return { down: new Set(), pressed: new Set(), pointer: { x: 0, y: 0, down: false } };
}

export function press(input, action) { if (!input.down.has(action)) input.pressed.add(action); input.down.add(action); }
export function release(input, action) { input.down.delete(action); }

// Attaches keyboard + pointer listeners to `el` (the canvas). `hooks.onKey(code, event)` receives every keydown
// (so the runtime can handle Enter / P / Esc); `hooks.onPointerDown()` fires on canvas taps.
export function attachInput(el, input, hooks = {}) {
  const onKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const act = KEYMAP[e.code];
    if (act) { if (!e.repeat) press(input, act); e.preventDefault(); }
    if (hooks.onKey && hooks.onKey(e.code, e)) e.preventDefault();
  };
  const onKeyUp = (e) => { const act = KEYMAP[e.code]; if (act) release(input, act); };
  const onBlur = () => { input.down.clear(); input.pointer.down = false; };
  const toView = (e) => {
    const r = el.getBoundingClientRect();
    input.pointer.x = ((e.clientX - r.left) / r.width) * W;
    input.pointer.y = ((e.clientY - r.top) / r.height) * H;
  };
  const onPointerDown = (e) => { toView(e); input.pointer.down = true; hooks.onPointerDown && hooks.onPointerDown(); };
  const onPointerMove = (e) => { toView(e); };
  const onPointerUp = () => { input.pointer.down = false; };
  el.addEventListener('keydown', onKeyDown);
  el.addEventListener('keyup', onKeyUp);
  el.addEventListener('blur', onBlur);
  el.addEventListener('pointerdown', onPointerDown);
  el.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  return () => {
    el.removeEventListener('keydown', onKeyDown); el.removeEventListener('keyup', onKeyUp);
    el.removeEventListener('blur', onBlur); el.removeEventListener('pointerdown', onPointerDown);
    el.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp); window.removeEventListener('pointercancel', onPointerUp);
  };
}
