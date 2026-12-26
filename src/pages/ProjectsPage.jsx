import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { store } from '../storage/projectStore.js';
import { parseProjectFile, serializeProject } from '../storage/projects.js';
import { TEMPLATES } from '../engine/templates/index.js';
import { getLicense } from '../export/licenses.js';
import { slugify } from '../export/gameFiles.js';
import { downloadBlob, downloadText } from '../utils/download.js';
import { award } from '../storage/achievements.js';

const TABS = [
  ['all', 'All projects', () => true],
  ['recent', 'Recently edited', null],
  ['drafts', 'Drafts', (p) => !p.exportedAt],
  ['remixes', 'Remixes', (p) => !!p.remixOf],
  ['exported', 'Exported', (p) => !!p.exportedAt],
];
const EMPTY = {
  all: 'No projects yet. Open a template and make a change — it is saved automatically.',
  recent: 'Nothing edited yet.',
  drafts: 'No drafts: every project has been exported at least once (or you have no projects).',
  remixes: 'No remixes yet. Open Explore Games and press Remix on an example.',
  exported: 'Nothing exported yet. Use “Export game (ZIP)” on a project.',
};
const when = (t) => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

export default function ProjectsPage() {
  const [st, setSt] = useState({ phase: 'loading', projects: [], damaged: [] });
  const [tab, setTab] = useState('all');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState('');
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    const r = await store.list();
    setSt(r.ok ? { phase: 'ok', projects: r.projects, damaged: r.damaged } : { phase: 'error', error: r.error, projects: [], damaged: [] });
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (id, fn) => { setBusy(id); setMsg(null); try { await fn(); } catch (e) { setMsg({ kind: 'err', text: e.message }); } finally { setBusy(''); await load(); } };

  const duplicate = (p) => act(p.id, async () => { const r = await store.duplicate(p.id); setMsg(r.ok ? { kind: 'ok', text: `Duplicated as “${r.project.name}”.` } : { kind: 'err', text: r.error }); });
  const remove = (p) => { if (!window.confirm(`Delete “${p.name}”? This cannot be undone. (Export it first if you want a copy.)`)) return; act(p.id, async () => { const r = await store.remove(p.id); setMsg(r.ok ? { kind: 'ok', text: `Deleted “${p.name}”.` } : { kind: 'err', text: r.error }); }); };
  const exportProject = (p) => { award('first-game-shared'); downloadText(`${slugify(p.name)}.workshop-project.json`, serializeProject(p)); setMsg({ kind: 'ok', text: 'Download started. This app cannot see whether the file was saved.' }); };
  const exportGame = (p) => act(p.id, async () => {
    const { buildGameZip } = await import('../export/zip.js');
    const { blob, zipName, fileCount } = await buildGameZip(p);
    downloadBlob(zipName, blob);
    award('first-game-shared');
    const m = await store.markExported(p.id);
    setMsg({ kind: m.ok ? 'ok' : 'warn', text: `Download started: ${zipName} (${fileCount} files). Unzip it and open index.html.${m.ok ? '' : ` Could not record the export: ${m.error}`}` });
  });
  const importFile = async (ev) => {
    const f = ev.target.files && ev.target.files[0]; ev.target.value = '';
    if (!f) return;
    if (f.size > 2_100 * 1024) { setMsg({ kind: 'err', text: 'That file is too large to be a Workshop project. Nothing was imported.' }); return; }
    let text; try { text = await f.text(); } catch { setMsg({ kind: 'err', text: 'The file could not be read. Nothing was imported.' }); return; }
    const r = parseProjectFile(text);
    if (!r.ok) { setMsg({ kind: 'err', text: `${r.error} Nothing was imported.` }); return; }
    const s = await store.save(r.project);
    if (!s.ok) { setMsg({ kind: 'err', text: s.error }); return; }
    setMsg(r.warnings.length ? { kind: 'warn', text: `Imported “${r.project.name}” with ${r.warnings.length} correction(s):`, list: r.warnings } : { kind: 'ok', text: `Imported “${r.project.name}”.` });
    await load();
  };

  const filtered = (() => {
    if (tab === 'recent') return st.projects.slice(0, 5);
    return st.projects.filter(TABS.find((t) => t[0] === tab)[2]);
  })();
  const count = (key) => (key === 'recent' ? Math.min(5, st.projects.length) : st.projects.filter(TABS.find((t) => t[0] === key)[2]).length);

  return (
    <div className="container" style={{ '--accent': 'var(--developers)' }}>
      <div className="page-head">
        <p className="muted"><Link to="/studio">← Studio</Link></p>
        <h1>My projects</h1>
        <p className="lead muted">Projects are stored in this browser on this device only (IndexedDB). Clearing site data deletes them — use “Project file” to keep a backup.</p>
      </div>
      <div className="dev-actions" style={{ marginBottom: '1rem' }}>
        <Link className="btn" to="/studio"><Icon name="FilePlus2" size={18} /> New from template</Link>
        <button type="button" className="btn ghost" onClick={() => fileRef.current && fileRef.current.click()}><Icon name="Upload" size={18} /> Import project file</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={importFile} aria-label="Import a project file" />
      </div>
      {msg && <div className={`notice ${msg.kind === 'ok' ? 'ok' : 'warn'}`} role={msg.kind === 'err' ? 'alert' : 'status'}>{msg.text}{msg.list && <ul>{msg.list.map((w) => <li key={w}>{w}</li>)}</ul>}</div>}

      {st.phase === 'loading' && <p className="muted" role="status">Loading projects…</p>}
      {st.phase === 'error' && <div className="notice warn" role="alert"><strong>Projects are unavailable.</strong> {st.error} <button type="button" className="btn ghost" onClick={load}>Try again</button><br />You can still use the editor and “Export config”, but nothing can be saved in this browser right now.</div>}

      {st.phase === 'ok' && (
        <>
          <div role="tablist" aria-label="Project filters" className="proj-tabs">
            {TABS.map(([key, label]) => (
              <button key={key} type="button" role="tab" id={`tab-${key}`} aria-selected={tab === key} aria-controls="proj-panel" className={`proj-tab ${tab === key ? 'on' : ''}`} onClick={() => setTab(key)}>{label} <span className="badge">{count(key)}</span></button>
            ))}
          </div>
          <div id="proj-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
            {filtered.length === 0 ? <div className="empty"><strong>Nothing here</strong>{EMPTY[tab]}</div> : (
              <div className="grid zones">
                {filtered.map((p) => (
                  <article key={p.id} className="card proj-card" data-testid="project">
                    <h2>{p.name}</h2>
                    <p className="muted">{p.sceneDoc?.level ? 'Tile level' : p.documentType === 'scene' ? 'Visual scene' : TEMPLATES[p.template]?.name || 'Game project'} · edited {when(p.updatedAt)}</p>
                    <p>
                      <span className="badge">{getLicense(p.license.id).label}</span>{' '}
                      {p.exportedAt ? <span className="badge">Exported {when(p.exportedAt)}</span> : <span className="badge soon">Draft</span>}{' '}
                      {p.remixOf && <span className="badge">Remix</span>} {p.publishedAt && <span className="badge">In My games</span>}
                    </p>
                    <div className="dev-actions">
                      <Link className="btn" to={p.sceneDoc?.level ? `/studio/level/${p.id}` : p.documentType === 'scene' ? `/studio/scene/${p.id}` : `/studio/project/${p.id}`}><Icon name="FolderOpen" size={18} /> Open</Link>
                      {p.documentType !== 'scene' && <button type="button" className="btn ghost" disabled={busy === p.id} onClick={() => exportGame(p)}><Icon name="Download" size={18} /> {busy === p.id ? 'Working…' : 'Export game'}</button>}
                      <button type="button" className="btn ghost" disabled={busy === p.id} onClick={() => duplicate(p)}><Icon name="Copy" size={18} /> Duplicate</button>
                      <button type="button" className="btn ghost" onClick={() => exportProject(p)}><Icon name="FileDown" size={18} /> Project file</button>
                      <button type="button" className="btn ghost" disabled={busy === p.id} onClick={() => remove(p)}><Icon name="Trash2" size={18} /> Delete</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
          {st.damaged.length > 0 && (
            <section className="section" aria-labelledby="dmg-h">
              <h2 id="dmg-h">Damaged or unreadable projects ({st.damaged.length})</h2>
              <p className="muted">These records could not be opened. They have not been changed or deleted.</p>
              <ul className="checklist">
                {st.damaged.map((d) => (
                  <li key={d.id} data-testid="damaged"><code>{String(d.id).slice(0, 12)}</code> — {d.reason}{' '}
                    <button type="button" className="btn ghost" onClick={() => downloadText(`damaged-${slugify(String(d.id))}.json`, JSON.stringify(d.raw, null, 2))}>Download raw data</button>{' '}
                    <button type="button" className="btn ghost" onClick={() => { if (window.confirm('Permanently delete this unreadable record?')) act(String(d.id), async () => { await store.remove(d.id); }); }}>Delete</button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
