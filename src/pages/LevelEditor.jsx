import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useHistory } from '../editor/useHistory.js';
import { store } from '../storage/projectStore.js';
import { makeSceneProject, serializeProject } from '../storage/projects.js';
import { createSceneDocument } from '../studio/scene/schema.js';
import { createLevel, editCell, SIZE } from '../studio/level/model.js';
import { startLevel, stepLevel } from '../studio/level/runtime.js';
import { downloadText } from '../utils/download.js';
import { DEFAULT_LICENSE } from '../export/licenses.js';
import { getProfile } from '../storage/profile.js';
import '../styles/level.css';

const tools = [
  ['block', 'Block', 'Solid terrain'], ['erase', 'Erase', 'Remove a tile or object'],
  ['player', 'Player', 'One starting point'], ['enemy', 'Hostile', 'Patrols and chases'],
  ['platform', 'Movement bar', 'Moving platform'], ['quest', 'Quest item', 'Collect to unlock the door'],
  ['door', 'Exit door', 'Reach to finish'],
];
const colors = { player: '#22d3ee', enemy: '#fb7185', quest: '#fbbf24', door: '#a78bfa', platform: '#34d399' };
const symbols = { player: 'P', enemy: '!', quest: '★', door: 'D', platform: '↔' };
const uid = () => globalThis.crypto?.randomUUID?.() || `e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
const cellKey = p => `${p.x},${p.y},${p.z}`;

function NewLevel() {
  const navigate = useNavigate(), started = useRef(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const name = 'My first level';
    const sceneDoc = { ...createSceneDocument(name), level: createLevel() };
    const project = makeSceneProject({ name, sceneDoc, license: { ...DEFAULT_LICENSE(), holder: getProfile().name } });
    store.save(project).then(result => {
      if (result.ok) navigate(`/studio/level/${result.project.id}`, { replace: true });
      else setError(result.error);
    });
  }, [navigate]);
  return <div className="container section">{error ? <p role="alert">{error} <Link to="/studio">Back to Studio</Link></p> : <p role="status">Creating level…</p>}</div>;
}

function LevelLoader({ id }) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    let active = true;
    store.get(id).then(r => { if (active) setResult(r); });
    return () => { active = false; };
  }, [id]);
  if (!result) return <div className="container section" role="status">Opening level…</div>;
  if (!result.ok) return <div className="container section"><p role="alert">{result.error}</p><Link to="/studio/projects">My projects</Link></div>;
  if (!result.project.sceneDoc?.level) return <Navigate to={result.project.documentType === 'scene' ? `/studio/scene/${id}` : `/studio/project/${id}`} replace />;
  return <LevelContent key={id} initial={result.project} />;
}

function Glyph({ type, x, y, size = 20 }) {
  return <g pointerEvents="none">
    {type === 'door' ? <rect x={x - size * .38} y={y - size * .55} width={size * .76} height={size * 1.1} rx="3" fill={colors[type]} stroke="#172033" strokeWidth="2" />
      : <circle cx={x} cy={y} r={size * .48} fill={colors[type]} stroke="#172033" strokeWidth="2" />}
    <text x={x} y={y + size * .28} textAnchor="middle" fill="#101827" fontSize={size * .72} fontWeight="bold">{symbols[type]}</text>
  </g>;
}

function LevelCanvas({ level, layer, cursor, onCell, onGridKey, game, canvasRef }) {
  const mode = level.mode, size = SIZE[mode], plane = level.planes[mode], playing = !!game;
  const blocks = useMemo(() => new Set(plane.blocks.map(cellKey)), [plane.blocks]);
  const entities = useMemo(() => new Map(plane.entities.map(e => [cellKey(e), e])), [plane.entities]);
  const tile = 30;
  const iso = (x, y, z) => ({ x: size.depth * 24 + 24 + (x - z) * 24, y: 24 + size.height * 24 + (x + z) * 12 - y * 24 });
  const diamond = (x, y, z) => { const p = iso(x, y, z); return `${p.x},${p.y} ${p.x+24},${p.y+12} ${p.x},${p.y+24} ${p.x-24},${p.y+12}`; };
  const cube = (x, y, z) => {
    const p = iso(x, y + 1, z);
    return <g key={`cube-${x}-${y}-${z}`} pointerEvents="none">
      <polygon points={`${p.x-24},${p.y+12} ${p.x},${p.y+24} ${p.x},${p.y+48} ${p.x-24},${p.y+36}`} fill="#456b84" stroke="#24374a" />
      <polygon points={`${p.x+24},${p.y+12} ${p.x},${p.y+24} ${p.x},${p.y+48} ${p.x+24},${p.y+36}`} fill="#35556f" stroke="#24374a" />
      <polygon points={diamond(x,y+1,z)} fill="#719bb0" stroke="#24374a" />
    </g>;
  };
  const cells = [];
  if (mode === '2d') {
    for (let y = size.height - 1; y >= 0; y--) for (let x = 0; x < size.width; x++) cells.push({ x, y, z: 0 });
  } else {
    for (let sum = 0; sum < size.width + size.depth - 1; sum++)
      for (let x = 0; x < size.width; x++) { const z = sum - x; if (z >= 0 && z < size.depth) cells.push({ x, y: layer, z }); }
  }
  const label = c => `Cell ${c.x + 1}, height ${c.y + 1}${mode === '3d' ? `, depth ${c.z + 1}` : ''}`;
  const interactive = c => playing ? {} : { onClick: () => onCell(c), role: 'button', 'aria-label': label(c) };
  const width = mode === '2d' ? size.width * tile : (size.width + size.depth) * 24 + 48;
  const height = mode === '2d' ? size.height * tile : (size.width + size.depth) * 12 + size.height * 24 + 48;
  const drawActor = (type, a) => {
    if (type === 'platform') {
      if (mode === '2d') return <rect key={a.id} pointerEvents="none" x={a.x * tile + 2}
        y={(size.height - a.y - .95) * tile} width={tile * 2 - 4} height={tile * .3} rx="3" fill={colors.platform} stroke="#172033" />;
      const top = [iso(a.x,a.y+.95,a.z), iso(a.x+2,a.y+.95,a.z), iso(a.x+2,a.y+.95,a.z+1), iso(a.x,a.y+.95,a.z+1)];
      const points = list => list.map(p => `${p.x},${p.y}`).join(' ');
      const lower = p => ({ x: p.x, y: p.y + 7 });
      return <g key={a.id} pointerEvents="none" stroke="#172033">
        <polygon points={points([top[1],top[2],lower(top[2]),lower(top[1])])} fill="#15976e" />
        <polygon points={points([top[2],top[3],lower(top[3]),lower(top[2])])} fill="#19b982" />
        <polygon points={points(top)} fill={colors.platform} />
      </g>;
    }
    if (mode === '2d') return <Glyph key={a.id} type={type} x={(a.x + (type === 'platform' ? 1 : .5))*tile} y={(size.height - a.y - .5)*tile} size={type === 'platform' ? 25 : 22} />;
    const p = iso(a.x + .5, a.y + .5, a.z + .5);
    return <Glyph key={a.id} type={type} x={p.x} y={p.y+12} size={21} />;
  };
  return <svg ref={canvasRef} className="level-canvas" viewBox={`0 0 ${width} ${height}`} tabIndex={0}
    role="group" aria-label={playing ? 'Level play area' : 'Level grid. Arrow keys move the cursor, Enter applies the tool.'}
    onKeyDown={onGridKey}>
    {mode === '2d' ? cells.map(c => {
      const k = cellKey(c), x = c.x * tile, y = (size.height - 1 - c.y) * tile;
      const entity = entities.get(k);
      return <g key={k} {...interactive(c)}>
        <rect x={x} y={y} width={tile} height={tile} fill={blocks.has(k) ? '#719bb0' : '#17283b'} stroke="#304359" />
        {!playing && entity && entity.type !== 'platform' && drawActor(entity.type, entity)}
        {!playing && cellKey(cursor) === k && <rect x={x+2} y={y+2} width={tile-4} height={tile-4} fill="none" stroke="#f8fafc" strokeWidth="2" pointerEvents="none" />}
      </g>;
    }) : cells.map(c => {
      const k = cellKey(c);
      return <g key={k}>
        {Array.from({ length: playing ? size.height : layer }, (_, y) => blocks.has(cellKey({ ...c, y })) && cube(c.x,y,c.z))}
        {!playing && blocks.has(k) && cube(c.x,layer,c.z)}
        {!playing && <polygon {...interactive(c)} points={diamond(c.x,layer+1,c.z)}
          fill={blocks.has(k) ? 'transparent' : '#20354b'} fillOpacity={blocks.has(k) ? 1 : .75}
          stroke={cellKey(cursor) === k ? '#fff' : '#547089'} strokeWidth={cellKey(cursor) === k ? 2.5 : 1} />}
      </g>;
    })}
    {!playing && plane.entities.filter(e => mode === '3d' ? e.y === layer : e.type === 'platform').map(e => drawActor(e.type, e))}
    {playing && plane.entities.filter(e => e.type === 'door' || e.type === 'quest' && !game.collected.includes(e.id)).map(e => drawActor(e.type, e))}
    {playing && game.platforms.map(p => drawActor('platform', { ...p, y: p.y - .65 }))}
    {playing && game.enemies.map(e => drawActor('enemy', { ...e, x: e.x - .15, z: e.z - .15 }))}
    {playing && game.player && drawActor('player', { ...game.player, x: game.player.x - .15, z: game.player.z - .15 })}
  </svg>;
}

function LevelContent({ initial }) {
  const history = useHistory({ name: initial.name, sceneDoc: initial.sceneDoc });
  const doc = history.state, level = doc.sceneDoc.level, mode = level.mode;
  const plane = level.planes[mode], size = SIZE[mode];
  const [tool, setTool] = useState('block');
  const [layer, setLayer] = useState(1);
  const [cursor, setCursor] = useState({ x: 0, y: 1, z: 0 });
  const [game, setGame] = useState(null);
  const [runId, setRunId] = useState(0);
  const [save, setSave] = useState({ status: 'saved' });
  const [notice, setNotice] = useState('');
  const project = useRef(initial), saved = useRef(doc), latest = useRef(doc);
  const queue = useRef(Promise.resolve()), canvas = useRef(null), keys = useRef(new Set()), gameRef = useRef(null);
  latest.current = doc;
  const persist = useCallback(() => {
    const snapshot = latest.current;
    if (snapshot === saved.current) return queue.current;
    queue.current = queue.current.then(async () => {
      if (snapshot === saved.current) return { ok: true };
      setSave({ status: 'saving' });
      const result = await store.save({ ...project.current, ...snapshot });
      if (result.ok) { project.current = result.project; saved.current = snapshot; }
      setSave(result.ok ? { status: latest.current === snapshot ? 'saved' : 'pending' } : { status: 'error', error: result.error });
      return result;
    }).catch(error => { setSave({ status: 'error', error: String(error) }); return { ok: false, error: String(error) }; });
    return queue.current;
  }, []);
  useEffect(() => {
    if (doc === saved.current) return undefined;
    setSave({ status: 'pending' });
    const timer = setTimeout(persist, 500);
    return () => clearTimeout(timer);
  }, [doc, persist]);
  useEffect(() => {
    const flush = () => { if (document.visibilityState === 'hidden') persist(); };
    window.addEventListener('pagehide', persist);
    document.addEventListener('visibilitychange', flush);
    return () => { window.removeEventListener('pagehide', persist); document.removeEventListener('visibilitychange', flush); persist(); };
  }, [persist]);
  const updateLevel = (fn, key = null) => history.set(current => {
    const next = fn(current.sceneDoc.level);
    return next === current.sceneDoc.level ? current : { ...current, sceneDoc: { ...current.sceneDoc, level: next } };
  }, key);
  const changeMode = next => {
    if (next === mode) return;
    updateLevel(l => ({ ...l, mode: next }));
    setLayer(1); setCursor({ x: 0, y: 1, z: 0 }); setNotice('');
  };
  const apply = c => {
    setCursor(c);
    const next = editCell(level, c, tool, uid());
    if (next === level) { setNotice('That cell is empty, occupied, or outside the tool’s bounds. Try Erase first or choose another cell.'); return; }
    updateLevel(l => editCell(l, c, tool, uid())); setNotice('');
  };
  const gridKey = event => {
    if (game) return;
    const directions = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,1], ArrowDown: [0,-1] };
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); apply(cursor); return; }
    const d = directions[event.key]; if (!d) return;
    event.preventDefault();
    const bound = (v, max) => Math.max(0, Math.min(max - 1, v));
    const next = { ...cursor, x: bound(cursor.x + d[0], size.width) };
    if (mode === '2d') next.y = bound(cursor.y + d[1], size.height);
    else { next.z = bound(cursor.z - d[1], size.depth); next.y = layer; }
    setCursor(next);
  };
  const start = () => {
    const state = startLevel(level);
    if (state.status === 'missing-player') { setNotice('Place a player before playing.'); return; }
    keys.current.clear(); gameRef.current = state; setGame(state); setRunId(n => n + 1); setNotice('');
    requestAnimationFrame(() => canvas.current?.focus());
  };
  const stop = () => { gameRef.current = null; keys.current.clear(); setGame(null); };
  useEffect(() => {
    if (!game) return undefined;
    let frame, last = performance.now(), accumulated = 0;
    const tick = now => {
      accumulated += Math.min(.08, (now - last) / 1000); last = now;
      if (accumulated >= 1 / 30 && gameRef.current) {
        const next = stepLevel(level, gameRef.current, keys.current, accumulated);
        accumulated = 0; gameRef.current = next; setGame(next);
        if (next.status !== 'playing') return;
      }
      frame = requestAnimationFrame(tick);
    };
    const keyMap = { ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown',
      KeyA: 'KeyA', KeyD: 'KeyD', KeyW: 'KeyW', KeyS: 'KeyS', Space: 'Space' };
    const down = e => {
      if (e.target?.closest?.('input, textarea, select, button, a')) return;
      const key = keyMap[e.code] || keyMap[e.key];
      if (key) { e.preventDefault(); keys.current.add(key); }
    };
    const up = e => { const key = keyMap[e.code] || keyMap[e.key]; if (key) keys.current.delete(key); };
    const blur = () => keys.current.clear();
    frame = requestAnimationFrame(tick);
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); keys.current.clear(); };
  // The game runs against the immutable level snapshot until stopped.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!game, level, runId]);
  useEffect(() => {
    const handler = e => {
      if (game || !(e.ctrlKey || e.metaKey) || e.target?.closest?.('input, textarea, select')) return;
      if (e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) history.redo(); else history.undo(); }
      else if (e.key.toLowerCase() === 'y') { e.preventDefault(); history.redo(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [!!game, history.undo, history.redo]);
  const exportFile = async () => {
    const result = await persist();
    if (result?.ok) downloadText('workshop-level.workshop-project.json', serializeProject(project.current));
  };
  const controls = mode === '3d' ? [['up','↑'], ['left','←'], ['down','↓'], ['right','→'], ['jump','Jump']]
    : [['left','←'], ['right','→'], ['jump','Jump']];
  const questCount = plane.entities.filter(e => e.type === 'quest').length;
  const status = save.status === 'saved' ? 'Saved locally' : save.status === 'error' ? 'Save failed' : save.status === 'saving' ? 'Saving…' : 'Unsaved changes';
  return <div className="container level-editor" style={{ '--accent': 'var(--developers)' }}>
    <div className="page-head">
      <p className="muted"><Link to="/studio">← Studio</Link> · <Link to="/studio/projects">My projects</Link></p>
      <h1>Level editor</h1>
      <label className="level-name">Project name <input value={doc.name} maxLength={60} onChange={e => history.set(c => ({ ...c, name: e.target.value }), 'name')} /></label>
    </div>
    <div className="save-bar" role="status"><strong>{status}</strong><span className="save-text">{save.error || 'Changes stay in this browser.'}</span>
      <div className="save-actions">
        <button className="btn ghost" disabled={!!game || !history.canUndo} onClick={history.undo}>Undo</button>
        <button className="btn ghost" disabled={!!game || !history.canRedo} onClick={history.redo}>Redo</button>
        <button className="btn ghost" onClick={persist}>Save now</button>
      </div>
    </div>
    <div className="level-layout">
      <section className="level-workspace" aria-label="Level workspace">
        <div className="level-toolbar">
          <div className="dev-actions" aria-label="Plane view">
            {['2d','3d'].map(m => <button key={m} className={`btn ${mode === m ? '' : 'ghost'}`} disabled={!!game} aria-pressed={mode === m} onClick={() => changeMode(m)}>{m.toUpperCase()} plane</button>)}
          </div>
          {game ? <div className="dev-actions"><button className="btn ghost" onClick={() => { const next = startLevel(level); keys.current.clear(); gameRef.current = next; setGame(next); setRunId(n => n + 1); canvas.current?.focus(); }}>Restart</button><button className="btn" onClick={stop}>Stop</button></div>
            : <button className="btn" onClick={start}>Play level</button>}
        </div>
        <div className="level-stage"><LevelCanvas level={level} layer={layer} cursor={cursor} onCell={apply} onGridKey={gridKey} game={game} canvasRef={canvas} /></div>
        {game ? <>
          <p role="status" className="level-status">{game.status === 'won' ? 'Level complete! You reached the door.' : game.status === 'lost' ? 'Game over. Restart to try again.' : `Quest items ${game.collected.length}/${questCount} · ${plane.entities.some(e => e.type === 'door') ? 'Reach the exit door' : 'No exit door placed'}`}</p>
          <div className="level-controls" aria-label="Movement controls">{controls.map(([key, label]) => <button key={key} className="btn ghost" aria-label={key} disabled={game.status !== 'playing'}
            onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); keys.current.add(key); }}
            onPointerUp={() => keys.current.delete(key)} onPointerCancel={() => keys.current.delete(key)}
            onLostPointerCapture={() => keys.current.delete(key)}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') keys.current.add(key); }}
            onKeyUp={() => keys.current.delete(key)}>{label}</button>)}</div>
          <p className="muted small">{mode === '2d' ? 'Move with A/D or arrow keys. Jump with Space, W or Up.' : 'Move with WASD or arrow keys. Jump with Space.'}</p>
        </> : <>
          <p className="muted small">Select a tool, then click a cell. Focus the grid and use arrow keys and Enter to edit with a keyboard.</p>
          <p className="level-status" role="status">{notice || `Selected cell: x ${cursor.x + 1}, height ${cursor.y + 1}${mode === '3d' ? `, depth ${cursor.z + 1}` : ''}`}</p>
        </>}
      </section>
      <aside className="level-panel">
        <h2>Build tools</h2>
        <div className="level-tools">{tools.map(([id, label, description]) => <button key={id} className={`level-tool ${tool === id ? 'active' : ''}`} disabled={!!game}
          aria-pressed={tool === id} onClick={() => { setTool(id); setNotice(''); }}>
          <span className="level-swatch" style={{ background: colors[id] || (id === 'block' ? '#719bb0' : '#64748b') }}>{id === 'erase' ? '×' : symbols[id] || '■'}</span>
          <span><strong>{label}</strong><small>{description}</small></span>
        </button>)}</div>
        {mode === '3d' && <label className="level-field">Editing height · {layer + 1}
          <input type="range" min="0" max={size.height - 1} value={layer} disabled={!!game} onChange={e => { const y = Number(e.target.value); setLayer(y); setCursor(c => ({ ...c, y })); }} />
          <small>Choose a layer to place or remove blocks in 3D.</small>
        </label>}
        <label className="level-field">Movement speed · {plane.speed.toFixed(1)}
          <input type="range" min="2" max="9" step=".5" value={plane.speed} disabled={!!game}
            onChange={e => updateLevel(l => ({ ...l, planes: { ...l.planes, [mode]: { ...l.planes[mode], speed: Number(e.target.value) } } }), `speed-${mode}`)} />
          <small>Adjust the player’s movement speed.</small>
        </label>
        <p className="muted small">Quest items are optional. Collect all placed items to unlock the door. Each plane keeps its own layout.</p>
        <button className="btn ghost" onClick={exportFile}>Export project file</button>
      </aside>
    </div>
  </div>;
}

export default function LevelEditor() {
  const { projectId } = useParams();
  return projectId === 'new' ? <NewLevel /> : <LevelLoader key={projectId} id={projectId} />;
}
