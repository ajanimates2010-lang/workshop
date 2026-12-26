import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { useHistory } from '../editor/useHistory.js';
import { store } from '../storage/projectStore.js';
import { makeSceneProject, serializeProject } from '../storage/projects.js';
import { DEFAULT_LICENSE } from '../export/licenses.js';
import { getProfile } from '../storage/profile.js';
import { downloadText } from '../utils/download.js';
import { applySceneKeyEvents, createRuntimeState, stepScene } from '../studio/scene/runtime.js';

const clone = (value) => JSON.parse(JSON.stringify(value));
const newId = (prefix) => `${prefix}-${globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`}`;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function NewScene() {
  const [state, setState] = useState({ phase: 'working' });
  const navigate = useNavigate();
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const project = makeSceneProject({ name: 'My first scene', license: { ...DEFAULT_LICENSE(), holder: getProfile().name } });
    store.save(project).then((result) => {
      if (result.ok) navigate(`/studio/scene/${result.project.id}`, { replace: true });
      else setState({ phase: 'error', error: result.error });
    });
  }, [navigate]);
  return <div className="container section"><p className="muted" role="status">{state.phase === 'working' ? 'Creating your scene…' : ''}</p>{state.phase === 'error' && <div className="notice warn" role="alert"><strong>Scene was not saved.</strong> {state.error}<p><Link className="btn" to="/studio">Back to Studio</Link></p></div>}</div>;
}

function SceneLoader({ id }) {
  const [state, setState] = useState({ phase: 'loading' });
  useEffect(() => {
    let live = true;
    store.get(id).then((result) => {
      if (!live) return;
      if (!result.ok) setState({ phase: 'error', error: result.error });
      else if (result.project.documentType !== 'scene') setState({ phase: 'error', error: 'This is a template game project. Open it with its game editor.' });
      else setState({ phase: 'ready', project: result.project });
    });
    return () => { live = false; };
  }, [id]);
  if (state.phase === 'loading') return <div className="container section muted" role="status">Opening scene…</div>;
  if (state.phase === 'error') return <div className="container section"><h1>Could not open this scene</h1><p className="field-error" role="alert">{state.error}</p><Link className="btn" to="/studio/projects">Back to My projects</Link></div>;
  if (state.project.sceneDoc?.level) return <Navigate to={`/studio/level/${id}`} replace />;
  return <SceneEditorContent key={state.project.id} initial={state.project} />;
}

function SceneEditorContent({ initial }) {
  const initialState = useMemo(() => ({ name: initial.name, sceneDoc: initial.sceneDoc }), [initial.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const history = useHistory(initialState);
  const doc = history.state;
  const [sceneId, setSceneId] = useState(doc.sceneDoc.startSceneId);
  const [selectedId, setSelectedId] = useState(null);
  const [preview, setPreview] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [snap, setSnap] = useState(false);
  const [runtimeState, setRuntimeState] = useState(null);
  const [save, setSave] = useState({ status: 'saved', at: initial.updatedAt });
  const projectRef = useRef(initial);
  const savedRef = useRef(initialState);
  const docRef = useRef(doc); docRef.current = doc;
  const svgRef = useRef(null);
  const dragRef = useRef(null);
  const runtimeRef = useRef(null);
  const keysRef = useRef(new Set());
  const scene = doc.sceneDoc.scenes.find((item) => item.id === sceneId) || doc.sceneDoc.scenes[0];
  const selected = scene.objects.find((item) => item.id === selectedId) || null;

  const persist = useCallback(async () => {
    const current = docRef.current;
    if (current === savedRef.current) return { ok: true };
    setSave((value) => ({ ...value, status: 'saving' }));
    const result = await store.save({ ...projectRef.current, name: current.name, sceneDoc: current.sceneDoc });
    if (result.ok) {
      projectRef.current = result.project;
      savedRef.current = current;
      setSave({ status: 'saved', at: result.project.updatedAt });
    } else setSave({ status: 'error', error: result.error });
    return result;
  }, []);

  useEffect(() => {
    if (doc === savedRef.current) return undefined;
    setSave((value) => value.status === 'saving' ? value : { ...value, status: 'pending' });
    const timer = setTimeout(persist, 550);
    return () => clearTimeout(timer);
  }, [doc, persist]);
  useEffect(() => {
    const flush = () => { if (document.visibilityState === 'hidden') persist(); };
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', persist);
    return () => { document.removeEventListener('visibilitychange', flush); window.removeEventListener('pagehide', persist); persist(); };
  }, [persist]);
  useEffect(() => {
    const onKey = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const tag = event.target?.tagName, type = event.target?.type;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (event.key.toLowerCase() === 'z' && !event.shiftKey) { event.preventDefault(); history.undo(); }
      else if (event.key.toLowerCase() === 'y' || (event.key.toLowerCase() === 'z' && event.shiftKey)) { event.preventDefault(); history.redo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [history]);

  const playTone = useCallback((tone) => {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      const context = new AudioContextClass();
      const oscillator = context.createOscillator(), gain = context.createGain();
      oscillator.type = 'sine'; oscillator.frequency.value = tone.frequency;
      gain.gain.setValueAtTime(.06, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + tone.duration / 1000);
      oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + tone.duration / 1000);
      setTimeout(() => context.close(), tone.duration + 100);
    } catch { /* Audio is optional when the browser blocks or lacks Web Audio. */ }
  }, []);
  const triggerKey = useCallback((key) => {
    const current = runtimeRef.current;
    if (!current) return;
    const result = applySceneKeyEvents(docRef.current.sceneDoc, sceneId, current, key);
    runtimeRef.current = result.state; setRuntimeState(result.state);
    result.sounds.forEach(playTone);
  }, [playTone, sceneId]);
  useEffect(() => {
    keysRef.current.clear();
    if (!playing) { runtimeRef.current = null; setRuntimeState(null); return undefined; }
    const initial = createRuntimeState(scene);
    runtimeRef.current = initial; setRuntimeState(initial);
    let frame = 0, last = performance.now();
    const tick = (now) => {
      if (!runtimeRef.current) return;
      const next = stepScene(scene, runtimeRef.current, keysRef.current, (now - last) / 1000);
      last = now; runtimeRef.current = next; setRuntimeState(next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const keyName = (event) => event.code === 'Space' ? 'Space' : ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key) ? event.key : event.code;
    const down = (event) => {
      if (event.target?.matches?.('input, textarea, select, button')) return;
      const key = keyName(event);
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyA', 'KeyD', 'KeyW', 'KeyS'].includes(key)) {
        event.preventDefault(); keysRef.current.add(key);
        if (!event.repeat && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(key)) triggerKey(key);
      }
    };
    const up = (event) => keysRef.current.delete(keyName(event));
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); keysRef.current.clear(); runtimeRef.current = null; };
  }, [playing, scene, triggerKey]);

  const updateDoc = (updater, key = null) => history.set(updater, key);
  const updateObject = (id, updater, key = null) => updateDoc((current) => {
    const next = clone(current);
    const targetScene = next.sceneDoc.scenes.find((item) => item.id === sceneId);
    const index = targetScene.objects.findIndex((item) => item.id === id);
    if (index >= 0) targetScene.objects[index] = updater(targetScene.objects[index]);
    return next;
  }, key);
  const updateScene = (updater, key = null) => updateDoc((current) => {
    const next = clone(current);
    const index = next.sceneDoc.scenes.findIndex((item) => item.id === sceneId);
    next.sceneDoc.scenes[index] = updater(next.sceneDoc.scenes[index]);
    return next;
  }, key);
  const setName = (name) => updateDoc((current) => ({ ...current, name, sceneDoc: { ...current.sceneDoc, metadata: { ...current.sceneDoc.metadata, title: name } } }), 'project-name');

  const addObject = (shape) => {
    if (scene.objects.length >= 500) return;
    const object = { id: newId('object'), name: shape === 'text' ? 'Text' : `New ${shape}`, kind: 'shape', shape, role: 'none', animation: 'none',
      text: shape === 'text' ? 'Your text' : '',
      transform: { x: Math.round(scene.viewport.width / 2 - 48), y: Math.round(scene.viewport.height / 2 - 32), width: shape === 'text' ? 180 : 96, height: shape === 'text' ? 48 : 64, rotation: 0 },
      appearance: { fill: '#8b5cf6', stroke: null, opacity: 1 }, collision: { enabled: true, shape: 'aabb', mode: 'static' }, visible: true, assetId: null };
    updateScene((current) => ({ ...current, objects: [...current.objects, object] }));
    setSelectedId(object.id);
    setPreview(false);
  };
  const addScene = () => {
    if (doc.sceneDoc.scenes.length >= 30) return;
    const id = newId('scene');
    const next = { id, name: `Scene ${doc.sceneDoc.scenes.length + 1}`, viewport: { ...scene.viewport }, physics: { ...scene.physics }, objects: [] };
    updateDoc((current) => ({ ...current, sceneDoc: { ...current.sceneDoc, scenes: [...current.sceneDoc.scenes, next] } }));
    setSceneId(id); setSelectedId(null); setPreview(false);
  };
  const chooseStartScene = () => updateDoc((current) => ({ ...current, sceneDoc: { ...current.sceneDoc, startSceneId: sceneId } }));
  const reorder = (id, offset) => updateScene((current) => {
    const objects = [...current.objects];
    const from = objects.findIndex((item) => item.id === id), to = clamp(from + offset, 0, objects.length - 1);
    if (from < 0 || from === to) return current;
    [objects[from], objects[to]] = [objects[to], objects[from]];
    return { ...current, objects };
  });
  const removeSelected = () => {
    if (!selected) return;
    updateDoc((current) => { const next = clone(current); const target = next.sceneDoc.scenes.find((item) => item.id === sceneId); target.objects = target.objects.filter((item) => item.id !== selected.id); next.sceneDoc.events = next.sceneDoc.events.filter((event) => event.targetId !== selected.id); return next; });
    setSelectedId(null);
  };
  const duplicateSelected = () => {
    if (!selected || scene.objects.length >= 500) return;
    const copy = clone(selected);
    copy.id = newId('object');
    copy.name = `${selected.name.slice(0, 55)} copy`;
    copy.role = 'none';
    copy.transform.x = clamp(copy.transform.x + 16, -1920, 3840);
    copy.transform.y = clamp(copy.transform.y + 16, -1080, 2160);
    updateScene((current) => ({ ...current, objects: [...current.objects, copy] }));
    setSelectedId(copy.id);
  };
  useEffect(() => {
    const onKey = (event) => {
      if (!selected || playing || preview || event.target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'd') {
        event.preventDefault(); duplicateSelected(); return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); removeSelected(); return; }
      if (event.key === 'Escape') { setSelectedId(null); return; }
      const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!direction || event.target?.closest?.('button, a, summary')) return;
      event.preventDefault();
      const step = event.shiftKey ? 10 : 1;
      updateObject(selected.id, (item) => ({ ...item, transform: { ...item.transform,
        x: clamp(item.transform.x + direction[0] * step, -1920, 3840),
        y: clamp(item.transform.y + direction[1] * step, -1080, 2160) } }), `nudge:${selected.id}`);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const editTransform = (key, value) => {
    const limits = { x: [-1920, 3840], y: [-1080, 2160], width: [8, 1920], height: [8, 1080], rotation: [-360, 360] }[key];
    updateObject(selected.id, (item) => ({ ...item, transform: { ...item.transform, [key]: clamp(value, limits[0], limits[1]) } }), `transform:${selected.id}:${key}`);
  };
  const pointerPosition = (event) => {
    const bounds = svgRef.current.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * scene.viewport.width / bounds.width, y: (event.clientY - bounds.top) * scene.viewport.height / bounds.height };
  };
  const startDrag = (event, object) => {
    if (preview) return;
    event.preventDefault(); event.stopPropagation();
    setSelectedId(object.id);
    svgRef.current.focus({ preventScroll: true });
    svgRef.current.setPointerCapture(event.pointerId);
    const point = pointerPosition(event);
    dragRef.current = { pointerId: event.pointerId, id: object.id, dx: point.x - object.transform.x, dy: point.y - object.transform.y };
  };
  const moveDrag = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const point = pointerPosition(event);
    const round = (value) => snap ? Math.round(value / 10) * 10 : Math.round(value);
    updateObject(drag.id, (item) => ({ ...item, transform: { ...item.transform, x: clamp(round(point.x - drag.dx), -1920, 3840), y: clamp(round(point.y - drag.dy), -1080, 2160) } }), `drag:${drag.id}`);
  };
  const endDrag = (event) => { if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null; };
  const addRule = () => {
    if (doc.sceneDoc.events.length >= 100) return;
    updateDoc((current) => ({ ...current, sceneDoc: { ...current.sceneDoc, events: [...current.sceneDoc.events, { id: newId('event'), sceneId, name: 'New event', key: 'Space', action: selected ? 'toggle-visibility' : 'play-tone', targetId: selected?.id || null, dx: 24, dy: 0, frequency: 440, duration: 180 }] } }));
  };
  const editRule = (id, patch) => updateDoc((current) => ({ ...current, sceneDoc: { ...current.sceneDoc, events: current.sceneDoc.events.map((event) => event.id === id ? { ...event, ...patch } : event) } }));
  const pressControl = (key) => { keysRef.current.add(key); triggerKey(key); };
  const releaseControl = (key) => { keysRef.current.delete(key); };
  const exportBackup = async () => {
    const result = await persist();
    if (!result.ok) return;
    downloadText(`${(doc.name || 'scene').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.workshop-project.json`, serializeProject(projectRef.current));
  };

  const saveLabel = save.status === 'saving' ? 'Saving…' : save.status === 'pending' ? 'Unsaved changes' : save.status === 'error' ? 'Save failed' : `Saved ${new Date(save.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  return (
    <div className="container scene-editor" style={{ '--accent': 'var(--developers)' }}>
      <div className="page-head">
        <p className="muted"><Link to="/studio">← Studio</Link> · <Link to="/studio/projects">My projects</Link></p>
        <label className="scene-title-label" htmlFor="scene-project-name">Scene project name</label>
        <input id="scene-project-name" className="scene-project-title" value={doc.name} maxLength={60} onChange={(event) => setName(event.target.value)} />
        <p className="muted">Place and arrange vector objects. Changes save automatically in this browser.</p>
      </div>
      <div className={`save-bar ${save.status === 'error' ? 'error' : save.status === 'saved' ? 'saved' : ''}`} role="status">
        <strong>{saveLabel}</strong><span className="save-text">{save.status === 'error' ? save.error : 'Scene projects stay on this device until you export a project file.'}</span>
        <div className="save-actions"><button type="button" className="btn ghost" disabled={!history.canUndo} onClick={history.undo} aria-label="Undo">Undo</button><button type="button" className="btn ghost" disabled={!history.canRedo} onClick={history.redo} aria-label="Redo">Redo</button><button type="button" className="btn ghost" onClick={persist}>Save now</button></div>
      </div>
      <div className="scene-layout">
        <section className="scene-canvas-panel" aria-label="Scene canvas">
          <div className="scene-toolbar">
            <div className="dev-actions"><button type="button" className="btn" disabled={playing || scene.objects.length >= 500} onClick={() => addObject('rectangle')}><Icon name="Square" size={17} /> Rectangle</button><button type="button" className="btn ghost" disabled={playing || scene.objects.length >= 500} onClick={() => addObject('circle')}><Icon name="Circle" size={17} /> Circle</button><button type="button" className="btn ghost" disabled={playing || scene.objects.length >= 500} onClick={() => addObject('text')}><Icon name="Type" size={17} /> Text</button></div>
            <div className="dev-actions"><button type="button" className={`btn ${preview ? '' : 'ghost'}`} disabled={playing} aria-pressed={preview} onClick={() => { setPreview((value) => !value); setSelectedId(null); }}><Icon name={preview ? 'Pencil' : 'Eye'} size={17} /> {preview ? 'Edit scene' : 'Preview'}</button><button type="button" className={`btn ${playing ? 'danger' : ''}`} onClick={() => { setPlaying((value) => !value); setPreview(false); setSelectedId(null); }}><Icon name={playing ? 'Square' : 'Play'} size={17} /> {playing ? 'Stop' : 'Play'}</button></div>
          </div>
          <div className="scene-stage-wrap">
            <svg ref={svgRef} tabIndex={0} className={`scene-stage ${preview ? 'is-preview' : ''} ${playing ? 'is-playing' : ''}`} viewBox={`0 0 ${scene.viewport.width} ${scene.viewport.height}`} role="img" aria-label={`${scene.name} ${playing ? 'game' : 'scene preview'}`} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
              <rect width={scene.viewport.width} height={scene.viewport.height} fill={scene.viewport.background} onPointerDown={() => !preview && !playing && setSelectedId(null)} />
              {scene.objects.filter((object) => playing ? runtimeState?.[object.id]?.visible !== false : object.visible !== false).map((object) => {
                const pose = runtimeState?.[object.id];
                const x = pose && playing ? pose.x : object.transform.x, y = pose && playing ? pose.y : object.transform.y;
                const { width, height, rotation } = object.transform;
                const transform = `rotate(${rotation} ${x + width / 2} ${y + height / 2})`;
                const common = { fill: object.appearance.fill, fillOpacity: object.appearance.opacity, stroke: object.appearance.stroke || 'none', strokeWidth: object.appearance.stroke ? 2 : 0 };
                return <g key={object.id} transform={transform} onPointerDown={(event) => !playing && startDrag(event, object)} style={{ cursor: preview || playing ? 'default' : 'move' }}>
                  <g>
                    {object.animation === 'float' && <animateTransform attributeName="transform" type="translate" values="0 0;0 -12;0 0" dur="2s" repeatCount="indefinite" />}
                    {object.animation === 'spin' && <animateTransform attributeName="transform" type="rotate" values={`0 ${x + width / 2} ${y + height / 2};360 ${x + width / 2} ${y + height / 2}`} dur="4s" repeatCount="indefinite" />}
                    {object.animation === 'pulse' && <animate attributeName="opacity" values="1;.55;1" dur="1.2s" repeatCount="indefinite" />}
                    {object.shape === 'rectangle' && <rect x={x} y={y} width={width} height={height} rx="8" {...common} />}
                    {object.shape === 'circle' && <ellipse cx={x + width / 2} cy={y + height / 2} rx={width / 2} ry={height / 2} {...common} />}
                    {object.shape === 'triangle' && <polygon points={`${x + width / 2},${y} ${x + width},${y + height} ${x},${y + height}`} {...common} />}
                    {object.shape === 'text' && <text x={x} y={y + Math.min(height * .72, 42)} fontSize={Math.max(16, Math.min(height * .68, 44))} fill={object.appearance.fill} opacity={object.appearance.opacity} fontWeight="700">{object.text || object.name}</text>}
                  </g>
                  {!preview && !playing && selectedId === object.id && <rect className="scene-selection" x={x - 4} y={y - 4} width={width + 8} height={height + 8} rx="5" />}
                </g>;
              })}
            </svg>
          </div>
          {playing && <div className="scene-play-hud"><p>Move with arrow keys or WASD{scene.physics.gravity > 0 ? ' · jump with Space or ↑' : ''}. Press keys you assigned to event rules to trigger them.</p><div className="scene-play-controls" aria-label="Touch controls">
            {['ArrowLeft', 'ArrowRight', ...(scene.physics.gravity > 0 ? ['Space'] : ['ArrowUp', 'ArrowDown'])].map((key) => <button key={key} type="button" className="btn ghost" onPointerDown={(event) => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); pressControl(key); }} onPointerUp={() => releaseControl(key)} onPointerCancel={() => releaseControl(key)} onLostPointerCapture={() => releaseControl(key)}>{key === 'Space' ? 'Jump' : key.replace('Arrow', '')}</button>)}
          </div></div>}
          <div className="scene-under-stage">
            <label htmlFor="scene-select">Scene</label><select id="scene-select" value={scene.id} onChange={(event) => { setSceneId(event.target.value); setSelectedId(null); }}>{doc.sceneDoc.scenes.map((item) => <option key={item.id} value={item.id}>{item.name}{item.id === doc.sceneDoc.startSceneId ? ' · start' : ''}</option>)}</select>
            <button type="button" className="btn ghost" disabled={doc.sceneDoc.scenes.length >= 30} onClick={addScene}><Icon name="Plus" size={17} /> Add scene</button>
            {scene.id !== doc.sceneDoc.startSceneId && <button type="button" className="btn ghost" onClick={chooseStartScene}>Set as start</button>}
            <label className="scene-check"><input type="checkbox" checked={snap} onChange={(event) => setSnap(event.target.checked)} /> Snap to 10 px</label>
          </div>
          <p className="muted dev-hint">Select an object to drag it. With the canvas focused, use arrow keys to move it 1 px, or Shift + arrow for 10 px. Ctrl/⌘ + D duplicates and Delete removes the selection.</p>
        </section>
        <aside className="scene-inspector" aria-label="Scene inspector">
          <section className="scene-inspector-section"><h2>Scene settings</h2>
            <label htmlFor="scene-name">Scene name</label><input id="scene-name" value={scene.name} maxLength={60} onChange={(event) => updateScene((current) => ({ ...current, name: event.target.value }))} />
            <label htmlFor="scene-background">Background</label><div className="scene-color"><input id="scene-background" type="color" value={scene.viewport.background} onChange={(event) => updateScene((current) => ({ ...current, viewport: { ...current.viewport, background: event.target.value } }), 'scene-background')} /><code>{scene.viewport.background}</code></div>
            <p className="muted scene-dimensions">Canvas {scene.viewport.width} × {scene.viewport.height}</p>
            <details className="dev-extra"><summary>Physics settings</summary><label htmlFor="scene-gravity">Gravity: {scene.physics.gravity}</label><input id="scene-gravity" type="range" min="0" max="1800" step="30" value={scene.physics.gravity} onChange={(event) => updateScene((current) => ({ ...current, physics: { ...current.physics, gravity: Number(event.target.value) } }), 'scene-gravity')} />
            <label htmlFor="scene-speed">Player speed: {scene.physics.moveSpeed}</label><input id="scene-speed" type="range" min="30" max="900" step="10" value={scene.physics.moveSpeed} onChange={(event) => updateScene((current) => ({ ...current, physics: { ...current.physics, moveSpeed: Number(event.target.value) } }), 'scene-speed')} />
            <label htmlFor="scene-jump">Jump strength: {scene.physics.jumpStrength}</label><input id="scene-jump" type="range" min="80" max="1200" step="20" value={scene.physics.jumpStrength} onChange={(event) => updateScene((current) => ({ ...current, physics: { ...current.physics, jumpStrength: Number(event.target.value) } }), 'scene-jump')} />
            <p className="muted scene-dimensions">Movement uses AABB blocking for solid objects and the scene floor.</p></details>
          </section>
          <section className="scene-inspector-section"><div className="scene-inspector-head"><h2>Objects</h2><span className="badge">{scene.objects.length}</span></div>
            {scene.objects.length ? <ul className="scene-object-list">{scene.objects.map((object, index) => <li key={object.id}><button type="button" className={selectedId === object.id ? 'selected' : ''} onClick={() => { setSelectedId(object.id); setPreview(false); }}><Icon name={object.shape === 'circle' ? 'Circle' : object.shape === 'text' ? 'Type' : 'Square'} size={16} />{object.name}{object.visible === false ? ' (hidden)' : ''}</button><button type="button" className="scene-layer-button" onClick={() => reorder(object.id, -1)} disabled={index === 0} aria-label={`Move ${object.name} forward`}>↑</button><button type="button" className="scene-layer-button" onClick={() => reorder(object.id, 1)} disabled={index === scene.objects.length - 1} aria-label={`Move ${object.name} backward`}>↓</button></li>)}</ul> : <p className="muted">This scene has no objects yet. Add a shape or text object above.</p>}
          </section>
          <details className="dev-extra"><summary>Key events ({doc.sceneDoc.events.filter((event) => event.sceneId === scene.id).length})</summary><section className="scene-inspector-section"><div className="scene-inspector-head"><h2>Events</h2><button type="button" className="btn ghost" disabled={doc.sceneDoc.events.length >= 100} onClick={addRule}><Icon name="Plus" size={16} /> Add key event</button></div>
            <p className="muted">Rules run in Play mode. They contain data only; imported projects cannot execute code.</p>
            {doc.sceneDoc.events.filter((event) => event.sceneId === scene.id).map((event) => <div className="scene-event-card" key={event.id}>
              <label htmlFor={`event-name-${event.id}`}>Rule name</label><input id={`event-name-${event.id}`} value={event.name} maxLength={60} onChange={(change) => editRule(event.id, { name: change.target.value })} />
              <div className="scene-number-grid"><div><label htmlFor={`event-key-${event.id}`}>When key pressed</label><select id={`event-key-${event.id}`} value={event.key} onChange={(change) => editRule(event.id, { key: change.target.value })}><option value="Space">Space</option><option value="ArrowLeft">Left arrow</option><option value="ArrowRight">Right arrow</option><option value="ArrowUp">Up arrow</option><option value="ArrowDown">Down arrow</option></select></div><div><label htmlFor={`event-action-${event.id}`}>Action</label><select id={`event-action-${event.id}`} value={event.action} onChange={(change) => editRule(event.id, { action: change.target.value, targetId: change.target.value === 'play-tone' ? null : (event.targetId || scene.objects[0]?.id || null) })}><option value="play-tone">Play tone</option><option value="toggle-visibility" disabled={!scene.objects.length}>Toggle object</option><option value="move-by" disabled={!scene.objects.length}>Move object</option></select></div></div>
              {event.action !== 'play-tone' && <><label htmlFor={`event-target-${event.id}`}>Target object</label><select id={`event-target-${event.id}`} value={event.targetId || ''} onChange={(change) => editRule(event.id, { targetId: change.target.value })}>{scene.objects.map((object) => <option key={object.id} value={object.id}>{object.name}</option>)}</select></>}
              {event.action === 'move-by' && <div className="scene-number-grid">{[['dx', 'Move X'], ['dy', 'Move Y']].map(([key, label]) => <div key={key}><label htmlFor={`event-${key}-${event.id}`}>{label}</label><input id={`event-${key}-${event.id}`} type="number" min="-500" max="500" value={event[key]} onChange={(change) => editRule(event.id, { [key]: Math.max(-500, Math.min(500, Number(change.target.value) || 0)) })} /></div>)}</div>}
              {event.action === 'play-tone' && <div className="scene-number-grid"><div><label htmlFor={`event-frequency-${event.id}`}>Tone Hz</label><input id={`event-frequency-${event.id}`} type="number" min="80" max="1200" value={event.frequency} onChange={(change) => editRule(event.id, { frequency: Math.max(80, Math.min(1200, Number(change.target.value) || 440)) })} /></div><div><label htmlFor={`event-duration-${event.id}`}>Duration ms</label><input id={`event-duration-${event.id}`} type="number" min="50" max="1500" value={event.duration} onChange={(change) => editRule(event.id, { duration: Math.max(50, Math.min(1500, Number(change.target.value) || 180)) })} /></div></div>}
              <button type="button" className="btn ghost" onClick={() => updateDoc((current) => ({ ...current, sceneDoc: { ...current.sceneDoc, events: current.sceneDoc.events.filter((item) => item.id !== event.id) } }))}><Icon name="Trash2" size={15} /> Remove event</button>
            </div>)}
          </section></details>
          {selected && <section className="scene-inspector-section"><div className="scene-inspector-head"><h2>Selected object</h2><div className="dev-actions"><button type="button" className="btn ghost" onClick={duplicateSelected} disabled={scene.objects.length >= 500}><Icon name="Copy" size={16} /> Duplicate</button><button type="button" className="btn ghost" onClick={removeSelected}><Icon name="Trash2" size={16} /> Delete</button></div></div>
            <label htmlFor="object-name">Name</label><input id="object-name" value={selected.name} maxLength={60} onChange={(event) => updateObject(selected.id, (item) => ({ ...item, name: event.target.value }))} />
            {selected.shape === 'text' && <><label htmlFor="object-text">Text</label><textarea id="object-text" rows={2} maxLength={500} value={selected.text || ''} onChange={(event) => updateObject(selected.id, (item) => ({ ...item, text: event.target.value }))} /></>}
            <div className="scene-number-grid">{[['x', 'X'], ['y', 'Y'], ['width', 'Width'], ['height', 'Height']].map(([key, label]) => <div key={key}><label htmlFor={`obj-${key}`}>{label}</label><input id={`obj-${key}`} type="number" value={selected.transform[key]} min={key === 'width' || key === 'height' ? 8 : undefined} onChange={(event) => { const value = Number(event.target.value); if (Number.isFinite(value)) editTransform(key, value); }} /></div>)}</div>
            <label htmlFor="object-rotation">Rotation: {selected.transform.rotation}°</label><input id="object-rotation" type="range" min="-360" max="360" value={selected.transform.rotation} onChange={(event) => editTransform('rotation', Number(event.target.value))} />
            <label htmlFor="object-fill">Fill color</label><div className="scene-color"><input id="object-fill" type="color" value={selected.appearance.fill} onChange={(event) => updateObject(selected.id, (item) => ({ ...item, appearance: { ...item.appearance, fill: event.target.value } }), `fill:${selected.id}`)} /><code>{selected.appearance.fill}</code></div>
            <label className="scene-check"><input type="checkbox" checked={selected.visible !== false} onChange={(event) => updateObject(selected.id, (item) => ({ ...item, visible: event.target.checked }))} /> Visible in preview</label>
            <label htmlFor="object-role">Game role</label><select id="object-role" value={selected.role || 'none'} onChange={(event) => updateScene((current) => ({ ...current, objects: current.objects.map((item) => item.id === selected.id ? { ...item, role: event.target.value, ...(event.target.value === 'player' ? { collision: { ...item.collision, enabled: true, mode: 'dynamic' } } : {}) } : event.target.value === 'player' ? { ...item, role: 'none' } : item) }))}><option value="none">Regular object</option><option value="player">Player control</option></select>
            <label htmlFor="object-animation">Animation</label><select id="object-animation" value={selected.animation || 'none'} onChange={(event) => updateObject(selected.id, (item) => ({ ...item, animation: event.target.value }))}><option value="none">None</option><option value="float">Float</option><option value="pulse">Pulse</option><option value="spin">Spin</option></select>
            <label htmlFor="object-collision-mode">Collision mode</label><select id="object-collision-mode" value={selected.collision.mode} onChange={(event) => updateObject(selected.id, (item) => ({ ...item, collision: { ...item.collision, mode: event.target.value, enabled: event.target.value !== 'trigger' } }))}><option value="static">Static wall</option><option value="dynamic">Physics body</option><option value="trigger">No blocking</option></select>
            <label htmlFor="object-collision-shape">Collision shape</label><select id="object-collision-shape" value={selected.collision.shape} onChange={(event) => updateObject(selected.id, (item) => ({ ...item, collision: { ...item.collision, shape: event.target.value } }))}><option value="aabb">Rectangle</option><option value="circle">Circle</option></select>
          </section>}
          <section className="scene-inspector-section"><h2>Project backup</h2><p className="muted">Download a portable scene project file to keep a copy.</p><button type="button" className="btn ghost" onClick={exportBackup}><Icon name="FileDown" size={17} /> Export project file</button></section>
        </aside>
      </div>
    </div>
  );
}

export default function SceneEditor() {
  const { projectId } = useParams();
  if (projectId === 'new') return <NewScene />;
  return <SceneLoader id={projectId} />;
}
