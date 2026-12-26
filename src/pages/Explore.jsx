import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import InlineGame from '../components/InlineGame.jsx';
import { EXAMPLES, getExample } from '../gallery/examples.js';
import { store } from '../storage/projectStore.js';
import { makeRemix } from '../storage/projects.js';
import { TEMPLATES } from '../engine/templates/index.js';
import { getLicense } from '../export/licenses.js';
import { getProfile } from '../storage/profile.js';
import { award } from '../storage/achievements.js';
import { getFavourites, toggleFavourite } from '../storage/favourites.js';
import { GAMES } from '../games/registry.js';

const TABS = [['examples', 'Examples'], ['mine', 'My games'], ['favs', 'Favourites']];

export default function Explore() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState('examples');
  const [tpl, setTpl] = useState('all');
  const [text, setText] = useState('');
  const [favs, setFavs] = useState(getFavourites);
  const [projects, setProjects] = useState({ phase: 'loading', list: [], error: '' });
  const [playing, setPlaying] = useState(null); // { key, title, config }
  const [msg, setMsg] = useState(null);

  const loadProjects = useCallback(async () => {
    const r = await store.list();
    setProjects(r.ok ? { phase: 'ok', list: r.projects, error: '' } : { phase: 'error', list: [], error: r.error });
  }, []);
  useEffect(() => { loadProjects(); }, [loadProjects]);
  useEffect(() => { // deep link from search: /explore?example=id
    const id = params.get('example'); const ex = id && getExample(id);
    if (ex) { setPlaying({ key: `example:${ex.id}`, title: ex.title, config: ex.config }); setTab('examples'); }
  }, [params]);

  const fav = (key) => { const r = toggleFavourite(key); setFavs(getFavourites()); if (!r.saved) setMsg({ kind: 'warn', text: 'Could not save this favourite in this browser.' }); };
  const isFav = (key) => favs.includes(key);

  const remix = async (source) => {
    const holder = getProfile().name;
    const rm = makeRemix(source, { holder });
    const r = await store.save(rm);
    if (!r.ok) { setMsg({ kind: 'err', text: `Remix NOT created: ${r.error}` }); return; }
    award('first-remix');
    nav(`/studio/project/${rm.id}`);
  };
  const remixExample = (e) => remix({ ref: `example:${e.id}`, title: e.title, author: e.author, licenseLabel: getLicense(e.license.id).label, template: e.template, config: e.config });
  const remixProject = (p) => remix({ ref: `project:${p.id}`, title: p.name, author: getProfile().name || 'me', licenseLabel: getLicense(p.license.id).label, template: p.template, config: p.config });
  const unpublish = async (p) => { const r = await store.setPublished(p.id, false); setMsg(r.ok ? { kind: 'ok', text: `“${p.name}” removed from My games (the project itself is untouched).` } : { kind: 'err', text: r.error }); loadProjects(); };

  const match = (title, template, extra = '') => (tpl === 'all' || template === tpl) && (!text.trim() || `${title} ${template} ${extra}`.toLowerCase().includes(text.trim().toLowerCase()));
  const examples = EXAMPLES.filter((e) => match(e.title, e.template, `${e.description} ${e.tags.join(' ')}`));
  const mine = projects.list.filter((p) => p.documentType !== 'scene' && p.publishedAt && match(p.name, p.template));
  const favItems = useMemo(() => favs.map((k) => {
    const [type, ...rest] = k.split(':'); const id = rest.join(':');
    if (type === 'game') { const g = GAMES.find((x) => x.id === id); return g ? { key: k, type, g } : { key: k, type, missing: true }; }
    if (type === 'example') { const e = getExample(id); return e ? { key: k, type, e } : { key: k, type, missing: true }; }
    if (type === 'project') { const p = projects.list.find((x) => x.id === id); return p ? { key: k, type, p } : { key: k, type, missing: projects.phase === 'ok' }; }
    return { key: k, type, missing: true };
  }), [favs, projects]);

  const Fav = ({ k, title }) => (<button type="button" className="btn ghost" aria-pressed={isFav(k)} aria-label={`${isFav(k) ? 'Remove' : 'Add'} favourite: ${title}`} onClick={() => fav(k)}><Icon name="Star" size={18} fill={isFav(k) ? 'currentColor' : 'none'} /> {isFav(k) ? 'Favourited' : 'Favourite'}</button>);
  const Meta = ({ template, license }) => (<p><span className="badge">{TEMPLATES[template].name}</span> <span className="badge">{getLicense(license.id).label}</span></p>);

  const ExampleCard = ({ e }) => (
    <article className="card gal-card" data-testid="example">
      <h2>{e.title}</h2><p className="muted">by {e.author} · built-in example</p><Meta template={e.template} license={e.license} />
      <p>{e.description}</p>
      <div className="dev-actions">
        <button type="button" className="btn" onClick={() => setPlaying({ key: `example:${e.id}`, title: e.title, config: e.config })}><Icon name="Play" size={18} /> Play</button>
        <button type="button" className="btn ghost" onClick={() => remixExample(e)}><Icon name="Copy" size={18} /> Remix</button>
        <Fav k={`example:${e.id}`} title={e.title} />
      </div>
    </article>
  );
  const ProjectCard = ({ p }) => (
    <article className="card gal-card" data-testid="mine">
      <h2>{p.name}</h2><p className="muted">by {getProfile().name || 'you'} · stored on this device only</p><Meta template={p.template} license={p.license} />
      {p.remixNote && <p className="muted">{p.remixNote}</p>}
      <div className="dev-actions">
        <button type="button" className="btn" onClick={() => setPlaying({ key: `project:${p.id}`, title: p.name, config: p.config })}><Icon name="Play" size={18} /> Play</button>
        <Link className="btn ghost" to={`/studio/project/${p.id}`}><Icon name="FolderOpen" size={18} /> Open</Link>
        <button type="button" className="btn ghost" onClick={() => remixProject(p)}><Icon name="Copy" size={18} /> Remix</button>
        <Fav k={`project:${p.id}`} title={p.name} />
        <button type="button" className="btn ghost" onClick={() => unpublish(p)}>Remove from My games</button>
      </div>
    </article>
  );

  return (
    <div className="container">
      <div className="page-head">
        <h1>Explore Games</h1>
        <p className="lead muted">Play and remix the built-in examples, show your own games here, and keep your favourites. Everything is stored on this device: there are no online games or other users.</p>
      </div>
      {msg && <div className={`notice ${msg.kind === 'ok' ? 'ok' : 'warn'}`} role={msg.kind === 'err' ? 'alert' : 'status'}>{msg.text}</div>}
      {playing && (
        <section className="gal-play" aria-label={`Playing ${playing.title}`}>
          <div className="gal-play-head"><strong>{playing.title}</strong><button type="button" className="btn ghost" onClick={() => { setPlaying(null); if (params.get('example')) setParams({}); }}><Icon name="X" size={18} /> Close</button></div>
          <InlineGame config={playing.config} />
          <p className="muted">Click the game, then press Enter to start.</p>
        </section>
      )}
      <div role="tablist" aria-label="Gallery sections" className="proj-tabs">
        {TABS.map(([k, label]) => (<button key={k} type="button" role="tab" id={`gt-${k}`} aria-selected={tab === k} aria-controls="gal-panel" className={`proj-tab ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{label}</button>))}
      </div>
      {tab !== 'favs' && (
        <div className="gal-tools">
          <div><label htmlFor="gal-q">Filter</label><input id="gal-q" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Name, tag…" /></div>
          <div><label htmlFor="gal-t">Template</label><select id="gal-t" value={tpl} onChange={(e) => setTpl(e.target.value)}><option value="all">All templates</option>{Object.values(TEMPLATES).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
        </div>
      )}
      <div id="gal-panel" role="tabpanel" aria-labelledby={`gt-${tab}`}>
        {tab === 'examples' && (examples.length ? <div className="grid zones">{examples.map((e) => <ExampleCard key={e.id} e={e} />)}</div> : <div className="empty"><strong>No examples match</strong>Try a different filter.</div>)}
        {tab === 'mine' && (
          projects.phase === 'error' ? <div className="notice warn" role="alert"><strong>Your games are unavailable.</strong> {projects.error}</div>
          : mine.length ? <div className="grid zones">{mine.map((p) => <ProjectCard key={p.id} p={p} />)}</div>
          : <div className="empty"><strong>Nothing here yet</strong>Open a project in the editor and tick “Show in My games”. This only lists it on this page, on this device — it does not share it with anyone. <br /><Link to="/studio/projects">Go to My projects</Link></div>
        )}
        {tab === 'favs' && (favItems.length ? (
          <ul className="checklist" data-testid="favs">
            {favItems.map((f) => (
              <li key={f.key} data-testid="fav">
                {f.type === 'game' && f.g && <><Link to={`/arcade/${f.g.id}`}>{f.g.title}</Link> <span className="badge">Arcade game</span></>}
                {f.type === 'example' && f.e && <><button type="button" className="btn ghost" onClick={() => { setPlaying({ key: f.key, title: f.e.title, config: f.e.config }); window.scrollTo(0, 0); }}>{f.e.title}</button> <span className="badge">Example</span></>}
                {f.type === 'project' && f.p && <><Link to={`/studio/project/${f.p.id}`}>{f.p.name}</Link> <span className="badge">My project</span></>}
                {f.missing && <span className="muted">{f.key} no longer exists</span>}
                {' '}<button type="button" className="btn ghost" onClick={() => fav(f.key)} aria-label={`Remove favourite ${f.key}`}>Remove</button>
              </li>
            ))}
          </ul>
        ) : <div className="empty"><strong>No favourites yet</strong>Use the Favourite button on an example, a game of yours, or an arcade game in the <Link to="/arcade">Arcade</Link>.</div>)}
      </div>
    </div>
  );
}
