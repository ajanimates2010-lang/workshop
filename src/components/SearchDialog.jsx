import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';
import { search, groupResults } from '../search/search.js';
import { loadAllItems } from '../search/items.js';

export default function SearchDialog({ onClose }) {
  const nav = useNavigate();
  const [items, setItems] = useState(null);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef(null), dialog = useRef(null);
  useEffect(() => { let live = true; loadAllItems().then((i) => { if (live) setItems(i); }).catch(() => { if (live) setItems([]); }); return () => { live = false; }; }, []);
  useEffect(() => { input.current && input.current.focus(); }, []);
  const results = useMemo(() => (items ? search(items, q, 30) : []), [items, q]);
  const groups = useMemo(() => groupResults(results), [results]);
  const flat = groups.flatMap((g) => g.items);
  useEffect(() => { setActive(0); }, [q]);
  const go = (it) => { onClose(); nav(it.path); };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(flat.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Enter' && flat[active]) { e.preventDefault(); go(flat[active]); }
    else if (e.key === 'Tab') { // keep focus inside the dialog
      const f = dialog.current.querySelectorAll('input, button'); const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };
  useEffect(() => { const el = document.getElementById(`sr-${active}`); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); }, [active]);
  let idx = -1;
  return (
    <div className="search-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="search-dialog" role="dialog" aria-modal="true" aria-label="Search The Workshop" ref={dialog} onKeyDown={onKey}>
        <div className="search-head">
          <Icon name="Search" size={20} />
          <input ref={input} type="text" role="combobox" aria-expanded={flat.length > 0} aria-controls="search-list" aria-activedescendant={flat.length ? `sr-${active}` : undefined} aria-label="Search games, quizzes, templates, examples and your projects" placeholder="Search games, quizzes, templates, projects…" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" spellCheck="false" />
          <button type="button" className="icon-btn" aria-label="Close search" onClick={onClose}><Icon name="X" size={18} /></button>
        </div>
        <p className="visually-hidden" role="status" aria-live="polite">{!items ? 'Loading search index' : q.trim() ? `${flat.length} result${flat.length === 1 ? '' : 's'}` : ''}</p>
        <div id="search-list" role="listbox" aria-label="Search results" className="search-results">
          {!items && <p className="muted pad">Loading…</p>}
          {items && !q.trim() && <p className="muted pad">Type to search. Searches this app only (and your projects stored in this browser). Tip: press Ctrl+K or / anywhere to open search.</p>}
          {items && q.trim() && flat.length === 0 && <p className="muted pad" data-testid="no-results">No matches for “{q}”.</p>}
          {groups.map((g) => (
            <div key={g.type} role="group" aria-label={g.label}>
              <div className="search-group">{g.label}</div>
              {g.items.map((it) => { idx += 1; const i = idx; return (
                <div key={it.id} id={`sr-${i}`} role="option" aria-selected={i === active} className={`search-item ${i === active ? 'on' : ''}`} onMouseEnter={() => setActive(i)} onClick={() => go(it)}>
                  <strong>{it.title}</strong>{it.subtitle && <span className="muted"> — {it.subtitle}</span>}
                </div>); })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
