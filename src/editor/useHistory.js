import { useCallback, useRef, useState } from 'react';

// Undo / redo over whole-document snapshots. Rapid changes with the same key (e.g. dragging one slider) merge into one step.
// The history lives in memory only: it is lost when the page is closed (the document itself is autosaved).
export function useHistory(initial, { limit = 100, mergeMs = 700 } = {}) {
  const [, force] = useState(0);
  const h = useRef({ past: [], present: initial, future: [], lastKey: null, lastAt: 0 });
  const rerender = () => force((n) => n + 1);
  const set = useCallback((next, key = null) => {
    const s = h.current, now = Date.now();
    const value = typeof next === 'function' ? next(s.present) : next;
    if (value === s.present) return;
    const merge = key && key === s.lastKey && now - s.lastAt < mergeMs;
    if (!merge) { s.past.push(s.present); if (s.past.length > limit) s.past.shift(); }
    s.present = value; s.future = []; s.lastKey = key; s.lastAt = now; rerender();
  }, [limit, mergeMs]);
  const undo = useCallback(() => { const s = h.current; if (!s.past.length) return; s.future.push(s.present); s.present = s.past.pop(); s.lastKey = null; rerender(); }, []);
  const redo = useCallback(() => { const s = h.current; if (!s.future.length) return; s.past.push(s.present); s.present = s.future.pop(); s.lastKey = null; rerender(); }, []);
  return { state: h.current.present, set, undo, redo, canUndo: h.current.past.length > 0, canRedo: h.current.future.length > 0 };
}
