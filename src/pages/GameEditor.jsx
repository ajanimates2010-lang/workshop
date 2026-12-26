import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { TEMPLATES, createDefaultConfig, sanitizeConfig, getSchema, serializeConfig, SECTIONS, createGame } from '../engine/index.js';
import { getPath, setPath, clone } from '../engine/util.js';
import { useHistory } from '../editor/useHistory.js';
import { store } from '../storage/projectStore.js';
import { makeProject } from '../storage/projects.js';
import { LICENSES, getLicense, DEFAULT_LICENSE } from '../export/licenses.js';
import { downloadBlob, downloadText } from '../utils/download.js';
import { award } from '../storage/achievements.js';
import { getProfile } from '../storage/profile.js';
import { CATEGORIES, forTemplate, applyComponent } from '../library/components.js';

function Preview({ config, full }) {
  const box = useRef(null), api = useRef(null);
  const [err, setErr] = useState('');
  const applied = useRef(config); // the config the running game was created with
  useEffect(() => {
    try { api.current = createGame(box.current, config, { touchControls: 'auto', onStateChange: (st) => { if (st === 'playing') award('first-game-played'); } }); } catch (e) { setErr(e.message); }
    return () => { if (api.current) api.current.destroy(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (applied.current === config) return undefined; // nothing changed: never restart a game the player is in
    const id = setTimeout(() => { try { if (api.current) { applied.current = config; api.current.setConfig(config); setErr(''); } } catch (e) { setErr(e.message); } }, 300);
    return () => clearTimeout(id);
  }, [config]);
  return (
    <div className={`dev-preview ${full ? 'full' : ''}`}>
      <div ref={box} data-testid="preview" />
      {err && <p className="field-error" role="alert">{err}</p>}
    </div>
  );
}

function Field({ e, config, onChange }) {
  const id = `f-${e.path.replace(/\./g, '-')}`;
  const v = getPath(config, e.path);
  const help = e.help ? <small id={`${id}-h`} className="muted">{e.help}</small> : null;
  const aria = e.help ? { 'aria-describedby': `${id}-h` } : {};
  if (e.type === 'range') return (
    <div className="dev-field"><label htmlFor={id}>{e.label}: <output htmlFor={id}>{v}{e.unit ? ` ${e.unit}` : ''}</output></label>
      <div className="dev-range-row">
        <button type="button" className="btn ghost" aria-label={`Decrease ${e.label}`} disabled={v <= e.min} onClick={() => onChange(e.path, Math.max(e.min, Number((v - (e.step || 1)).toFixed(6))))}>−</button>
        <input id={id} type="range" min={e.min} max={e.max} step={e.step} value={v} onChange={(ev) => onChange(e.path, Number(ev.target.value))} {...aria} />
        <button type="button" className="btn ghost" aria-label={`Increase ${e.label}`} disabled={v >= e.max} onClick={() => onChange(e.path, Math.min(e.max, Number((v + (e.step || 1)).toFixed(6))))}>+</button>
      </div>{help}</div>);
  if (e.type === 'select') return (
    <div className="dev-field"><label htmlFor={id}>{e.label}</label>
      <select id={id} value={v} onChange={(ev) => onChange(e.path, ev.target.value)} {...aria}>{e.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>{help}</div>);
  if (e.type === 'toggle') return (
    <div className="dev-field row"><input id={id} type="checkbox" checked={!!v} onChange={(ev) => onChange(e.path, ev.target.checked)} {...aria} /><label htmlFor={id}>{e.label}</label>{help}</div>);
  if (e.type === 'color') return (
    <div className="dev-field row"><label htmlFor={id}>{e.label}</label><input id={id} type="color" value={v} onChange={(ev) => onChange(e.path, ev.target.value)} /><code>{v}</code></div>);
  if (e.type === 'textarea') return (
    <div className="dev-field"><label htmlFor={id}>{e.label}</label><textarea id={id} rows={3} maxLength={e.max} value={v} onChange={(ev) => onChange(e.path, ev.target.value)} /></div>);
  return (
    <div className="dev-field"><label htmlFor={id}>{e.label}</label><input id={id} type="text" maxLength={e.max} value={v} onChange={(ev) => onChange(e.path, ev.target.value)} /></div>);
}

function SettingsGroup({ title, count, initiallyOpen = false, forceOpen = false, children }) {
  const [open, setOpen] = useState(initiallyOpen);
  const expanded = forceOpen || open;
  return (
    <section className="dev-settings-group">
      <h2><button type="button" className="dev-group-toggle" aria-expanded={expanded} onClick={() => setOpen(!open)} disabled={forceOpen}>
        <span>{title}</span><span className="muted">{count} settings · {expanded ? '−' : '+'}</span>
      </button></h2>
      <div hidden={!expanded} className="dev-group-body">{children}</div>
    </section>
  );
}

export default function GameEditor() {
  const { templateId, projectId } = useParams();
  if (projectId) return <ProjectLoader key={projectId} id={projectId} />;
  const tpl = Object.hasOwn(TEMPLATES, templateId) ? TEMPLATES[templateId] : null;
  if (!tpl) return <Navigate to="/studio" replace />;
  return <Editor key={`new-${templateId}`} tpl={tpl} initial={null} />;
}

function ProjectLoader({ id }) {
  const [st, setSt] = useState({ phase: 'loading' });
  useEffect(() => {
    let live = true;
    store.get(id).then((r) => { if (live) setSt(r.ok ? { phase: 'ok', project: r.project, warnings: r.warnings } : { phase: 'error', error: r.error }); });
    return () => { live = false; };
  }, [id]);
  if (st.phase === 'loading') return <div className="container section muted" role="status">Opening project…</div>;
  if (st.phase === 'error') return (
    <div className="container section">
      <h1>Could not open this project</h1>
      <p className="field-error" role="alert">{st.error}</p>
      <Link className="btn" to="/studio/projects">Back to My projects</Link>
    </div>
  );
  if (st.project.documentType === 'scene') return <Navigate to={`/studio/scene/${id}`} replace />;
  return <Editor tpl={TEMPLATES[st.project.template]} initial={st.project} loadWarnings={st.warnings} />;
}

const fmtTime = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

function Editor({ tpl, initial, loadWarnings = [] }) {
  const initialDoc = useMemo(() => (initial
    ? { name: initial.name, license: initial.license, config: initial.config }
    : { name: tpl.name, license: { ...DEFAULT_LICENSE(), holder: getProfile().name }, config: createDefaultConfig(tpl.id) }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const hist = useHistory(initialDoc);
  const doc = hist.state;
  const [full, setFull] = useState(false);
  const [msg, setMsg] = useState(loadWarnings.length ? { kind: 'warn', text: `Opened with ${loadWarnings.length} correction${loadWarnings.length > 1 ? 's' : ''} to damaged values:`, list: loadWarnings } : null);
  const [save, setSave] = useState(initial ? { status: 'saved', at: initial.updatedAt } : { status: 'new' });
  const [busy, setBusy] = useState(false);
  const [published, setPublished] = useState(!!(initial && initial.publishedAt));
  const [libCat, setLibCat] = useState(CATEGORIES[0]);
  const [search, setSearch] = useState('');
  const fileRef = useRef(null);
  const schema = useMemo(() => getSchema(tpl.id), [tpl.id]);
  const query = search.trim().toLowerCase();

  // ---- autosave ----
  const projectRef = useRef(initial);
  const savedRef = useRef(initialDoc);
  const docRef = useRef(doc); docRef.current = doc;
  const inFlight = useRef(null), timer = useRef(0), again = useRef(false);
  const persist = useCallback(async () => {
    clearTimeout(timer.current);
    if (inFlight.current) { again.current = true; return inFlight.current; }
    const d = docRef.current;
    if (d === savedRef.current) return { ok: true };
    setSave((s) => ({ ...s, status: 'saving' }));
    const run = (async () => {
      const base = projectRef.current || makeProject({ template: tpl.id, name: d.name, config: d.config, license: d.license });
      const r = await store.save({ ...base, name: d.name, config: d.config, license: d.license });
      if (r.ok) {
        const first = !projectRef.current;
        projectRef.current = r.project; savedRef.current = d;
        if (first) award('first-game-created');
        if (first) { try { window.history.replaceState(null, '', `#/studio/project/${r.project.id}`); } catch { /* ignore */ } }
        setSave({ status: 'saved', at: r.project.updatedAt });
      } else setSave({ status: 'error', error: r.error });
      return r;
    })();
    inFlight.current = run;
    const res = await run;
    inFlight.current = null;
    if (again.current) { again.current = false; if (docRef.current !== savedRef.current && res.ok) persist(); }
    return res;
  }, [tpl.id]);
  useEffect(() => {
    if (doc === savedRef.current) return undefined;
    timer.current = setTimeout(persist, 800);
    return () => clearTimeout(timer.current);
  }, [doc, persist]);
  useEffect(() => {
    const flush = () => { if (document.visibilityState === 'hidden' || document.visibilityState === undefined) persist(); };
    document.addEventListener('visibilitychange', flush); window.addEventListener('pagehide', persist);
    return () => { document.removeEventListener('visibilitychange', flush); window.removeEventListener('pagehide', persist); persist(); }; // leaving the editor saves too
  }, [persist]);
  const unsaved = doc !== savedRef.current;
  useEffect(() => {
    if (!unsaved && save.status !== 'error') return undefined;
    const h = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [unsaved, save.status]);

  // ---- undo / redo shortcuts (not while typing in a text box, which has its own undo) ----
  useEffect(() => {
    const h = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const tag = e.target && e.target.tagName, type = e.target && e.target.type;
      if (tag === 'TEXTAREA' || (tag === 'INPUT' && ['text', 'search', 'number'].includes(type))) return;
      if (e.target && e.target.closest && e.target.closest('.wg-root')) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); hist.undo(); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); hist.redo(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [hist]);

  const change = (path, value) => { hist.set((d) => { const c = clone(d.config); setPath(c, path, value); return { ...d, config: c }; }, `cfg:${path}`); setMsg(null); };
  const setName = (name) => hist.set((d) => ({ ...d, name }), 'name');
  const setLic = (patch, key) => hist.set((d) => ({ ...d, license: { ...d.license, ...patch } }), `lic:${key}`);
  const reset = () => { hist.set((d) => ({ ...d, config: createDefaultConfig(tpl.id) })); setMsg({ kind: 'ok', text: 'Settings reset to defaults. You can undo this.' }); };

  const doExportConfig = () => {
    const slug = (doc.config.title || tpl.id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || tpl.id;
    downloadText(`${slug}.workshop-game.json`, serializeConfig(doc.config));
    setMsg({ kind: 'ok', text: 'Download started. Check your browser\'s downloads to find the file — this app cannot see whether it was saved.' });
  };
  const doExportGame = async () => {
    setBusy(true); setMsg(null);
    try {
      await persist();
      const { buildGameZip } = await import('../export/zip.js');
      const project = { ...(projectRef.current || {}), name: doc.name, template: tpl.id, config: doc.config, license: doc.license };
      const { blob, zipName, fileCount } = await buildGameZip(project);
      downloadBlob(zipName, blob);
      award('first-game-shared');
      let note = '';
      if (projectRef.current) { const m = await store.markExported(projectRef.current.id); if (!m.ok) note = ` (Could not record the export in your project list: ${m.error})`; }
      setMsg({ kind: 'ok', text: `Download started: ${zipName} (${fileCount} files, ${(blob.size / 1024).toFixed(0)} kB). Unzip it and open index.html — it runs offline.${note}` });
    } catch (e) { setMsg({ kind: 'err', text: `Export failed: ${e.message}` }); } finally { setBusy(false); }
  };
  const doImport = async (ev) => {
    const f = ev.target.files && ev.target.files[0]; ev.target.value = '';
    if (!f) return;
    if (f.size > 200 * 1024) { setMsg({ kind: 'err', text: 'That file is too large to be a game config (limit 200 kB). Nothing was changed.' }); return; }
    let text; try { text = await f.text(); } catch { setMsg({ kind: 'err', text: 'The file could not be read. Nothing was changed.' }); return; }
    const r = sanitizeConfig(text);
    if (!r.ok) { setMsg({ kind: 'err', text: `${r.error} Nothing was changed.` }); return; }
    if (r.config.template !== tpl.id) { setMsg({ kind: 'err', text: `This config is for the "${TEMPLATES[r.config.template].name}" template. Open that template's editor to load it. Nothing was changed.` }); return; }
    hist.set((d) => ({ ...d, config: r.config }));
    setMsg(r.warnings.length ? { kind: 'warn', text: `Imported with ${r.warnings.length} correction${r.warnings.length > 1 ? 's' : ''}:`, list: r.warnings } : { kind: 'ok', text: 'Config imported. You can undo this.' });
  };

  const togglePublished = async (on) => {
    await persist();
    if (!projectRef.current) { setMsg({ kind: 'err', text: 'Save the project first: change any setting, wait for “Saved”, then try again.' }); return; }
    const r = await store.setPublished(projectRef.current.id, on);
    if (!r.ok) { setMsg({ kind: 'err', text: r.error }); return; }
    projectRef.current = { ...projectRef.current, publishedAt: on ? Date.now() : null }; setPublished(on);
    setMsg({ kind: 'ok', text: on ? 'Listed under Explore Games → My games. This only lists it on this device; nothing was shared with anyone.' : 'Removed from My games.' });
  };
  const useComponent = (c) => {
    const next = applyComponent(doc.config, c);
    if (!next) { setMsg({ kind: 'err', text: `“${c.name}” does not fit this template.` }); return; }
    hist.set((d) => ({ ...d, config: next })); setMsg({ kind: 'ok', text: `Applied “${c.name}”. You can undo this.` });
  };
  const libItems = forTemplate(tpl.id).filter((c) => c.category === libCat);
  const lic = getLicense(doc.license.id);
  const saveText = save.status === 'saving' ? 'Saving…'
    : save.status === 'saved' ? `Saved in this browser at ${fmtTime(save.at)}`
    : save.status === 'error' ? save.error
    : 'Not saved yet — your project is saved automatically after your first change.';

  return (
    <div className={`container dev-editor ${full ? 'is-full' : ''}`} style={{ '--accent': 'var(--developers)' }}>
      <div className="page-head">
        <p className="muted"><Link to="/studio">← Studio</Link> · <Link to="/studio/projects">My projects</Link></p>
        <h1>{tpl.name} editor</h1>
      </div>
      <div className={`save-bar ${save.status}`} role="status" aria-live="polite" data-save={save.status}>
        <span className="save-text">{save.status === 'error' ? <strong>NOT SAVED: </strong> : null}{save.status === 'error' ? save.error.replace(/^NOT SAVED:\s*/, '') : saveText}</span>
        {save.status === 'error' && <button type="button" className="btn ghost" onClick={persist}>Retry save</button>}
        <span className="save-actions">
          <button type="button" className="btn ghost" onClick={hist.undo} disabled={!hist.canUndo} aria-label="Undo"><Icon name="Undo2" size={18} /> Undo</button>
          <button type="button" className="btn ghost" onClick={hist.redo} disabled={!hist.canRedo} aria-label="Redo"><Icon name="Redo2" size={18} /> Redo</button>
        </span>
      </div>
      {projectRef.current && projectRef.current.remixNote && <p className="notice" data-testid="remix-note">{projectRef.current.remixNote}</p>}
      <div className="dev-layout">
        <section className="dev-stage" aria-label="Game preview">
          {full && <button type="button" className="btn dev-back" onClick={() => setFull(false)}><Icon name="ArrowLeft" size={18} /> Back to editor</button>}
          <Preview config={doc.config} full={full} />
          <p className="muted dev-hint">Click the game (or press Tab to focus it), then press Enter to start. Changes restart the preview after a short pause. Undo history is kept only while this page is open.</p>
        </section>
        <section className="dev-panel" aria-label="Game settings">
          <div className="dev-actions">
            <button type="button" className="btn" onClick={() => setFull(true)}><Icon name="Maximize" size={18} /> Play full size</button>
            <button type="button" className="btn" onClick={doExportGame} disabled={busy}><Icon name="Download" size={18} /> {busy ? 'Building…' : 'Export game (ZIP)'}</button>
            <button type="button" className="btn ghost" onClick={reset}><Icon name="RotateCcw" size={18} /> Reset</button>
            <button type="button" className="btn ghost" onClick={doExportConfig}><Icon name="Download" size={18} /> Export config</button>
            <button type="button" className="btn ghost" onClick={() => fileRef.current && fileRef.current.click()}><Icon name="Upload" size={18} /> Import config</button>
            <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={doImport} aria-label="Import a game config file" />
          </div>
          {msg && (
            <div className={`notice ${msg.kind === 'ok' ? 'ok' : 'warn'}`} role={msg.kind === 'err' ? 'alert' : 'status'}>
              {msg.text}{msg.list && <ul>{msg.list.map((w) => <li key={w}>{w}</li>)}</ul>}
            </div>
          )}
          <fieldset className="fieldset dev-section"><legend>Project</legend>
            <div className="dev-field"><label htmlFor="project-name">Project name</label><input id="project-name" type="text" maxLength={60} value={doc.name} onChange={(e) => setName(e.target.value)} /></div>
          </fieldset>
          <div className="dev-settings-search">
            <label htmlFor="game-settings-search">Find a setting</label>
            <div className="dev-search-row"><input id="game-settings-search" type="search" value={search} placeholder="Search gameplay, colour, sound…" onChange={(e) => setSearch(e.target.value)} />
              {search && <button type="button" className="btn ghost" onClick={() => setSearch('')}>Clear</button>}
            </div>
          </div>
          {SECTIONS.map((sec) => {
            const fields = schema.filter((e) => e.section === sec && (!e.when || e.when(doc.config)) && (!query || [e.label, e.section, e.help, e.path].some((v) => v?.toLowerCase().includes(query))));
            if (!fields.length) return null;
            return (
              <SettingsGroup key={sec} title={sec} count={fields.length} initiallyOpen={sec === 'Gameplay'} forceOpen={!!query}>
                {fields.map((e) => <Field key={e.path} e={e} config={doc.config} onChange={change} />)}
              </SettingsGroup>
            );
          })}
          {query && !schema.some((e) => (!e.when || e.when(doc.config)) && [e.label, e.section, e.help, e.path].some((v) => v?.toLowerCase().includes(query))) && <p className="muted" role="status">No matching settings. Try another search or clear it.</p>}
          <details className="dev-extra"><summary>Component library and presets</summary><fieldset className="fieldset dev-section"><legend>Component library</legend>
            <div className="dev-field"><label htmlFor="lib-cat">Category</label>
              <select id="lib-cat" value={libCat} onChange={(e) => setLibCat(e.target.value)}>{CATEGORIES.filter((k) => forTemplate(tpl.id).some((c) => c.category === k)).map((k) => <option key={k} value={k}>{k}</option>)}</select></div>
            <ul className="lib-list">
              {libItems.map((c) => (
                <li key={c.id} className="lib-item" data-testid="component">
                  <span><strong>{Object.values(c.patch).filter((v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)).map((v, i) => <span key={i} className="swatch" style={{ background: v }} />)}{c.name}</strong><small>{c.description}</small></span>
                  <button type="button" className="btn ghost" onClick={() => useComponent(c)} aria-label={`Apply ${c.name}`}>Apply</button>
                </li>
              ))}
            </ul>
          </fieldset></details>
          <details className="dev-extra"><summary>Gallery and export licence</summary><fieldset className="fieldset dev-section"><legend>Gallery</legend>
            <div className="dev-field row"><input id="publish" type="checkbox" checked={published} onChange={(e) => togglePublished(e.target.checked)} aria-describedby="publish-h" /><label htmlFor="publish">Show in Explore Games → My games</label>
              <small id="publish-h" className="muted">Only lists this project on this device. Nothing is uploaded or shared; use Export game (ZIP) to give a copy to someone.</small></div>
          </fieldset>
          <fieldset className="fieldset dev-section"><legend>Licence for exported game</legend>
            <div className="dev-field"><label htmlFor="lic-id">Licence</label>
              <select id="lic-id" value={doc.license.id} onChange={(e) => setLic({ id: e.target.value }, 'id')} aria-describedby="lic-help">{LICENSES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select>
              <small id="lic-help" className="muted">{lic.summary} This is a convenience, not legal advice.</small></div>
            <div className="dev-field"><label htmlFor="lic-holder">Copyright holder</label><input id="lic-holder" type="text" maxLength={80} value={doc.license.holder} placeholder="Your name (optional)" onChange={(e) => setLic({ holder: e.target.value }, 'holder')} /></div>
            <div className="dev-field"><label htmlFor="lic-year">Year</label><input id="lic-year" type="number" min={1970} max={2200} value={doc.license.year} onChange={(e) => { const y = parseInt(e.target.value, 10); if (Number.isInteger(y)) setLic({ year: y }, 'year'); }} /></div>
          </fieldset></details>
        </section>
      </div>
    </div>
  );
}
