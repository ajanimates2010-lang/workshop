import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { createLevel, editCell, validateLevel, SIZE } from '../src/studio/level/model.js';
import { startLevel, stepLevel } from '../src/studio/level/runtime.js';
import { createSceneDocument, validateSceneDocument } from '../src/studio/scene/schema.js';
import { createStore, makeSceneProject, serializeProject, parseProjectFile } from '../src/storage/projects.js';

const cell = (x, y, z = 0) => ({ x, y, z });
const bare = (mode = '2d') => {
  const level = createLevel();
  level.mode = mode;
  level.planes[mode].entities = [{ id: 'p', type: 'player', ...cell(1, 1) }];
  return level;
};
const run = (level, state, keys = [], frames = 1) => {
  for (let i = 0; i < frames; i++) state = stepLevel(level, state, new Set(keys), 1 / 30);
  return state;
};

test('levels start valid and preserve independent planes', () => {
  const original = createLevel();
  assert.equal(validateLevel(original).ok, true);
  const changed = editCell(original, cell(3, 2), 'block');
  assert.equal(changed.planes['3d'], original.planes['3d']);
  assert.equal(original.planes['2d'].blocks.length + 1, changed.planes['2d'].blocks.length);
  const switched = { ...changed, mode: '3d' };
  assert.equal(validateLevel(switched).ok, true);
  assert.equal(switched.planes['2d'].blocks.length, changed.planes['2d'].blocks.length);
});

test('placement respects bounds, overlap, unique actors and erasing a platform', () => {
  let level = bare();
  assert.equal(editCell(level, cell(-1, 1), 'block'), level);
  assert.equal(editCell(level, cell(1, 1), 'block'), level);
  assert.equal(editCell(level, cell(19, 1), 'platform', 'bar'), level);
  level = editCell(level, cell(3, 1), 'platform', 'bar');
  assert.equal(editCell(level, cell(4, 1), 'block'), level);
  assert.equal(editCell(level, cell(2, 1), 'platform', 'other'), level);
  level = editCell(level, cell(4, 1), 'erase');
  assert.equal(level.planes['2d'].entities.length, 1);
  level = editCell(level, cell(5, 1), 'player', 'new-player');
  assert.equal(level.planes['2d'].entities.filter(e => e.type === 'player').length, 1);
  assert.equal(level.planes['2d'].entities[0].x, 5);
  assert.equal(validateLevel(level).ok, true);
});

test('validation rejects duplicate, malformed and overlapping cells', () => {
  const a = createLevel();
  a.planes['2d'].blocks.push({ ...a.planes['2d'].blocks[0] });
  assert.equal(validateLevel(a).ok, false);
  const b = createLevel();
  b.planes['3d'].entities[0].y = 0;
  assert.equal(validateLevel(b).ok, false);
  const c = createLevel();
  c.planes['2d'].speed = Infinity;
  assert.equal(validateLevel(c).ok, false);
  assert.equal(validateLevel({ version: 1, mode: 'other' }).ok, false);
  assert.equal(validateLevel(null).ok, false);
});

test('player lands, moves, jumps and stops against blocks', () => {
  let level = bare();
  level = editCell(level, cell(3, 1), 'block');
  let state = run(level, startLevel(level), [], 5);
  assert.equal(state.player.grounded, true);
  state = run(level, state, ['right'], 30);
  assert.ok(state.player.x + state.player.w <= 3.001);
  state = run(level, state, ['jump', 'right'], 5);
  assert.ok(state.player.y > 1.5);
  assert.equal(state.status, 'playing');
});

test('quest items unlock the door and a door alone can finish a level', () => {
  let level = bare();
  level = editCell(level, cell(3, 1), 'quest', 'q');
  level = editCell(level, cell(5, 1), 'door', 'd');
  let state = run(level, startLevel(level), ['right'], 35);
  assert.equal(state.status, 'won');
  assert.deepEqual(state.collected, ['q']);
  const locked = { ...state, status: 'playing', collected: [], player: { ...state.player, x: 5.1 } };
  assert.equal(run(level, locked).status, 'playing');
  let simple = bare();
  simple = editCell(simple, cell(2, 1), 'door', 'd');
  assert.equal(run(simple, startLevel(simple), ['right'], 10).status, 'won');
});

test('hostiles cause a loss and missing players cannot start', () => {
  let level = bare();
  level = editCell(level, cell(3, 1), 'enemy', 'e');
  assert.equal(run(level, startLevel(level), ['right'], 20).status, 'lost');
  level = editCell(level, cell(1, 1), 'erase');
  assert.equal(startLevel(level).status, 'missing-player');
});

test('3D movement uses depth and respects the edge of the plane', () => {
  const level = bare('3d');
  const state = run(level, startLevel(level), ['down'], 90);
  assert.ok(state.player.z > 8);
  assert.ok(state.player.z + state.player.d <= SIZE['3d'].depth);
  assert.equal(state.status, 'playing');
});

test('moving bars advance and carry a rider', () => {
  let level = bare();
  level = editCell(level, cell(4, 1), 'platform', 'bar');
  const state = startLevel(level);
  state.player = { ...state.player, x: 4.3, y: 1.95, grounded: true };
  const next = run(level, state);
  assert.ok(next.platforms[0].x > state.platforms[0].x);
  assert.ok(next.player.x > state.player.x);
});

test('level survives scene validation, project export, import and IndexedDB', async () => {
  const sceneDoc = { ...createSceneDocument('Level'), level: createLevel() };
  assert.equal(validateSceneDocument(sceneDoc).ok, true);
  const project = makeSceneProject({ name: 'Level', sceneDoc });
  const imported = parseProjectFile(serializeProject(project));
  assert.equal(imported.ok, true);
  assert.deepEqual(imported.project.sceneDoc.level, project.sceneDoc.level);
  const store = createStore(new IDBFactory());
  try {
    assert.equal((await store.save(project)).ok, true);
    assert.deepEqual((await store.get(project.id)).project.sceneDoc.level, sceneDoc.level);
  } finally { await store.close(); }
  sceneDoc.level.planes['2d'].entities[0].x = -1;
  assert.equal(validateSceneDocument(sceneDoc).ok, false);
});
