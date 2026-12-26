import { validateLevel } from '../level/model.js';

const ID = /^[a-z0-9][a-z0-9._:-]{0,79}$/i;
const HEX = /^#[0-9a-f]{6}$/i;
const SHAPES = new Set(['rectangle', 'circle', 'triangle', 'text']);
const ANIMATIONS = new Set(['none', 'float', 'pulse', 'spin']);
const MODES = new Set(['static', 'dynamic', 'trigger']);
const KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);
const ACTIONS = new Set(['move-by', 'toggle-visibility', 'play-tone']);
const finite = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;

export function createSceneDocument(name = 'My first scene') {
  const sceneId = 'scene-main';
  return {
    format: 'workshop-scene', version: 2, startSceneId: sceneId,
    scenes: [{
      id: sceneId, name: 'Main scene', viewport: { width: 960, height: 540, background: '#111827' },
      physics: { gravity: 0, moveSpeed: 260, jumpStrength: 420 },
      objects: [{ id: 'object-player', name: 'Player', kind: 'shape', shape: 'rectangle', role: 'player', animation: 'none',
        transform: { x: 120, y: 180, width: 48, height: 48, rotation: 0 },
        appearance: { fill: '#22d3ee', stroke: null, opacity: 1 },
        collision: { enabled: true, shape: 'aabb', mode: 'dynamic' }, visible: true, assetId: null }],
    }],
    events: [], metadata: { title: String(name).slice(0, 60) },
  };
}

export function validateSceneDocument(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, errors: ['Scene document must be an object.'] };
  if (raw.format !== 'workshop-scene' || ![1, 2].includes(raw.version)) errors.push('Unsupported scene document format or version.');
  const levelCheck = raw.level === undefined ? null : validateLevel(raw.level);
  if (levelCheck && !levelCheck.ok) errors.push(levelCheck.error);
  if (!Array.isArray(raw.scenes) || raw.scenes.length < 1 || raw.scenes.length > 30) errors.push('A scene project must contain between 1 and 30 scenes.');
  const scenes = Array.isArray(raw.scenes) ? raw.scenes : [];
  const sceneIds = new Set(), objectIds = new Set(), objectScene = new Map();
  const cleanScenes = [];
  for (const [sceneIndex, scene] of scenes.entries()) {
    const where = `Scene ${sceneIndex + 1}`;
    if (!scene || typeof scene !== 'object' || Array.isArray(scene)) { errors.push(`${where} must be an object.`); continue; }
    if (typeof scene.id !== 'string' || !ID.test(scene.id) || sceneIds.has(scene.id)) errors.push(`${where} has a missing or duplicate id.`);
    else sceneIds.add(scene.id);
    if (typeof scene.name !== 'string' || !scene.name.trim() || scene.name.length > 60) errors.push(`${where} name must be 1–60 characters.`);
    const v = scene.viewport;
    if (!v || !finite(v.width, 320, 1920) || !finite(v.height, 180, 1080) || typeof v.background !== 'string' || !HEX.test(v.background)) errors.push(`${where} has invalid viewport settings.`);
    const physics = scene.physics || { gravity: 0, moveSpeed: 260, jumpStrength: 420 };
    if (!finite(physics.gravity, 0, 1800) || !finite(physics.moveSpeed, 30, 900) || !finite(physics.jumpStrength, 80, 1200)) errors.push(`${where} has invalid physics settings.`);
    if (!Array.isArray(scene.objects) || scene.objects.length > 500) errors.push(`${where} must have at most 500 objects.`);
    const objects = Array.isArray(scene.objects) ? scene.objects : [];
    const cleanObjects = [];
    let playerCount = 0;
    for (const [objectIndex, object] of objects.entries()) {
      const item = `${where}, object ${objectIndex + 1}`;
      const errorCount = errors.length;
      if (!object || typeof object !== 'object' || Array.isArray(object)) { errors.push(`${item} must be an object.`); continue; }
      if (typeof object.id !== 'string' || !ID.test(object.id) || objectIds.has(object.id)) errors.push(`${item} has a missing or duplicate id.`);
      else { objectIds.add(object.id); objectScene.set(object.id, scene.id); }
      if (typeof object.name !== 'string' || !object.name.trim() || object.name.length > 60) errors.push(`${item} name must be 1–60 characters.`);
      if (!SHAPES.has(object.shape)) errors.push(`${item} uses an unsupported shape.`);
      const t = object.transform, a = object.appearance, c = object.collision;
      if (!t || !finite(t.x, -1920, 3840) || !finite(t.y, -1080, 2160) || !finite(t.width, 8, 1920) || !finite(t.height, 8, 1080) || !finite(t.rotation, -360, 360)) errors.push(`${item} has invalid transform values.`);
      if (!a || typeof a.fill !== 'string' || !HEX.test(a.fill) || !(a.stroke === null || (typeof a.stroke === 'string' && HEX.test(a.stroke))) || !finite(a.opacity, 0, 1)) errors.push(`${item} has invalid appearance values.`);
      const role = object.role || (typeof object.name === 'string' && object.name.toLowerCase() === 'player' ? 'player' : 'none');
      const mode = c?.mode || (role === 'player' ? 'dynamic' : c?.enabled ? 'static' : 'trigger');
      if (!c || typeof c.enabled !== 'boolean' || !['aabb', 'circle'].includes(c.shape) || !MODES.has(mode)) errors.push(`${item} has invalid collision settings.`);
      if (object.visible !== undefined && typeof object.visible !== 'boolean') errors.push(`${item} has invalid visibility.`);
      const animation = object.animation || 'none';
      if (!['none', 'player'].includes(role)) errors.push(`${item} has an invalid role.`);
      if (!ANIMATIONS.has(animation)) errors.push(`${item} has an invalid animation preset.`);
      if (role === 'player') playerCount += 1;
      if (object.assetId !== null && object.assetId !== undefined) errors.push(`${item} references an asset that is not supported in scene format 2.`);
      if (errors.length === errorCount) cleanObjects.push({ id: object.id, name: object.name.trim().slice(0, 60), kind: 'shape', shape: object.shape,
        text: object.shape === 'text' && typeof object.text === 'string' ? object.text.slice(0, 500) : '', role, animation,
        transform: { x: t.x, y: t.y, width: t.width, height: t.height, rotation: t.rotation },
        appearance: { fill: a.fill.toLowerCase(), stroke: a.stroke?.toLowerCase() || null, opacity: a.opacity },
        collision: { enabled: c.enabled, shape: c.shape, mode: MODES.has(mode) ? mode : 'static' }, visible: object.visible !== false, assetId: null });
    }
    if (playerCount > 1) errors.push(`${where} can have at most one player object.`);
    if (v) cleanScenes.push({ id: scene.id, name: String(scene.name || '').trim().slice(0, 60), viewport: { width: v.width, height: v.height, background: String(v.background).toLowerCase() },
      physics: { gravity: finite(physics.gravity, 0, 1800) ? physics.gravity : 0, moveSpeed: finite(physics.moveSpeed, 30, 900) ? physics.moveSpeed : 260, jumpStrength: finite(physics.jumpStrength, 80, 1200) ? physics.jumpStrength : 420 }, objects: cleanObjects });
  }
  if (!sceneIds.has(raw.startSceneId)) errors.push('Start scene id does not reference a scene in this document.');
  const events = Array.isArray(raw.events) ? raw.events : [];
  if (!Array.isArray(raw.events) && raw.version === 2) errors.push('Scene events must be an array.');
  if (events.length > 100) errors.push('A scene project can contain at most 100 event rules.');
  const eventIds = new Set();
  const cleanEvents = [];
  for (const [eventIndex, event] of events.entries()) {
    const where = `Event ${eventIndex + 1}`;
    if (!event || typeof event !== 'object' || Array.isArray(event)) { errors.push(`${where} must be an object.`); continue; }
    if (typeof event.id !== 'string' || !ID.test(event.id) || eventIds.has(event.id)) errors.push(`${where} has a missing or duplicate id.`); else eventIds.add(event.id);
    if (!sceneIds.has(event.sceneId) || !KEYS.has(event.key) || !ACTIONS.has(event.action)) errors.push(`${where} has an invalid scene, key, or action.`);
    if (event.action !== 'play-tone' && (!objectIds.has(event.targetId) || objectScene.get(event.targetId) !== event.sceneId)) errors.push(`${where} references an object outside its scene.`);
    if (event.action === 'move-by' && (!finite(event.dx, -500, 500) || !finite(event.dy, -500, 500))) errors.push(`${where} has invalid movement values.`);
    if (event.action === 'play-tone' && (!finite(event.frequency, 80, 1200) || !finite(event.duration, 50, 1500))) errors.push(`${where} has invalid sound settings.`);
    cleanEvents.push({ id: event.id, sceneId: event.sceneId, name: typeof event.name === 'string' ? event.name.trim().slice(0, 60) : '', key: event.key,
      action: event.action, targetId: typeof event.targetId === 'string' ? event.targetId : null,
      dx: finite(event.dx, -500, 500) ? event.dx : 0, dy: finite(event.dy, -500, 500) ? event.dy : 0,
      frequency: finite(event.frequency, 80, 1200) ? event.frequency : 440, duration: finite(event.duration, 50, 1500) ? event.duration : 180 });
  }
  try { if (JSON.stringify(raw).length > 2_000_000) errors.push('Scene document exceeds the 2 MB limit.'); }
  catch { errors.push('Scene document must contain only JSON data.'); }
  return errors.length ? { ok: false, errors } : { ok: true, document: { format: 'workshop-scene', version: 2, startSceneId: raw.startSceneId, scenes: cleanScenes, events: cleanEvents,
    metadata: { title: typeof raw.metadata?.title === 'string' ? raw.metadata.title.slice(0, 60) : '' },
    ...(levelCheck?.ok ? { level: levelCheck.level } : {}) } };
}

