import { useRef } from 'react';
import Icon from '../../components/Icon.jsx';

export function Hud({ items }) {
  return (
    <dl className="hud">
      {items.map((i) => (
        <div key={i.label}><dt>{i.label}</dt><dd>{i.value}</dd></div>
      ))}
    </dl>
  );
}

export function Overlay({ title, children, actions, passive }) {
  return (
    <div className={`overlay${passive ? ' passive' : ''}`} role="status" aria-live="polite">
      <div className="overlay-card">
        <h3>{title}</h3>
        {children && <p className="muted">{children}</p>}
        {actions && <div className="overlay-actions">{actions}</div>}
      </div>
    </div>
  );
}

/** On-screen direction pad; only shown on touch-first devices (see CSS). */
export function DPad({ onDir }) {
  const b = (dir, icon, label, cls) => (
    <button type="button" className={`dpad-btn ${cls}`} aria-label={label} onPointerDown={(e) => { e.preventDefault(); onDir(dir); }}>
      <Icon name={icon} size={24} />
    </button>
  );
  return (
    <div className="dpad" aria-label="Direction pad">
      {b('up', 'ArrowUp', 'Up', 'up')}
      {b('left', 'ArrowLeft', 'Left', 'left')}
      {b('right', 'ArrowRight', 'Right', 'right')}
      {b('down', 'ArrowDown', 'Down', 'down')}
    </div>
  );
}

/** Returns a function that calls `fn` only the first time. Used to record "played" on first real input. */
export function useOnce(fn) {
  const done = useRef(false);
  return () => { if (!done.current) { done.current = true; fn?.(); } };
}

export function canvasSetup(canvas, w, h) {
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}
