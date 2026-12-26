// Storage + export tests (Node, with an in-memory IndexedDB). Run: node --test tests/projects.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import { IDBFactory } from 'fake-indexeddb';
import { createStore, makeProject, makeSceneProject, readRecord, parseProjectFile, serializeProject, DB_NAME, DB_VERSION } from '../src/storage/projects.js';
import { createSceneDocument, validateSceneDocument } from '../src/studio/scene/schema.js';
import { applySceneKeyEvents, createRuntimeState, stepScene } from '../src/studio/scene/runtime.js';
import { createDefaultConfig, sanitizeConfig } from '../src/engine/config.js';
import { TEMPLATE_LIST } from '../src/engine/templates/index.js';
import { buildGameFiles, slugify } from '../src/export/gameFiles.js';
import { LICENSES, licenseText, sanitizeLicense } from '../src/export/licenses.js';

const mk = (over = {}) => makeProject({ template: 'platformer', name: 'My game', config: createDefaultConfig('platformer'), ...over });
const fresh = () => createStore(new IDBFactory());

test('create, list, get, update, delete a project', async () => {
  const st = fresh(), p = mk();
  assert.equal((await st.save(p)).ok, true);
  const l = await st.list(); assert.equal(l.ok, true); assert.equal(l.projects.length, 1); assert.equal(l.projects[0].name, 'My game');
  const g = await st.get(p.id); assert.equal(g.ok, true); assert.deepEqual(g.project.config, p.config);
  const edited = { ...g.project, name: 'Renamed' }; edited.config.gameplay.lives = 7;
  const s2 = await st.save(edited); assert.equal(s2.ok, true); assert.ok(s2.project.updatedAt >= p.updatedAt);
  assert.equal((await st.get(p.id)).project.config.gameplay.lives, 7);
  assert.equal((await st.remove(p.id)).ok, true);
  assert.equal((await st.list()).projects.length, 0);
  assert.equal((await st.get(p.id)).ok, false);
});
test('list is sorted by most recently edited', async () => {
  const st = fresh(); const a = mk({ name: 'A' }), b = mk({ name: 'B' });
  await st.save(a); await new Promise((r) => setTimeout(r, 5)); await st.save(b); await new Promise((r) => setTimeout(r, 5)); await st.save({ ...a, name: 'A2' });
  assert.deepEqual((await st.list()).projects.map((x) => x.name), ['A2', 'B']);
});
test('duplicate makes an independent copy; markExported sets exportedAt only', async () => {
  const st = fresh(), p = mk(); await st.save(p);
  const d = await st.duplicate(p.id); assert.equal(d.ok, true); assert.notEqual(d.project.id, p.id); assert.match(d.project.name, /\(copy\)$/);
  assert.equal((await st.list()).projects.length, 2);
  const before = (await st.get(p.id)).project; assert.equal(before.exportedAt, null);
  await st.markExported(p.id); const after = (await st.get(p.id)).project;
  assert.ok(after.exportedAt > 0); assert.equal(after.updatedAt, before.updatedAt);
});
test('storage failure is reported, never thrown, and never claims success', async () => {
  const st = createStore(null);
  const r = await st.save(mk()); assert.equal(r.ok, false); assert.match(r.error, /IndexedDB is not available/);
  assert.equal((await st.list()).ok, false); assert.equal((await st.available()).ok, false);
  const bad = createStore({ open() { throw new Error('boom'); } }); assert.equal((await bad.save(mk())).ok, false);
});
test('saving an invalid project is refused with NOT SAVED', async () => {
  const st = fresh(); const p = mk(); p.config = { nope: true };
  const r = await st.save(p); assert.equal(r.ok, false); assert.match(r.error, /NOT SAVED/);
  assert.equal((await st.list()).projects.length, 0);
});
test('damaged and future-version records are listed as damaged, kept untouched, never crash the list', async () => {
  const factory = new IDBFactory(); const st = createStore(factory); await st.save(mk());
  await new Promise((res, rej) => { const rq = factory.open(DB_NAME, DB_VERSION); rq.onsuccess = () => { const tx = rq.result.transaction('projects', 'readwrite'); const s = tx.objectStore('projects');
    s.put({ id: 'bad1', template: 'platformer', name: 'x', config: 'garbage' }); s.put({ id: 'bad2', template: 'nope', config: {} }); s.put({ id: 'future', schema: 99, template: 'platformer', config: createDefaultConfig('platformer') });
    tx.oncomplete = () => { rq.result.close(); res(); }; tx.onerror = () => rej(tx.error); }; });
  const l = await st.list(); assert.equal(l.ok, true); assert.equal(l.projects.length, 1); assert.equal(l.damaged.length, 3);
  assert.ok(l.damaged.some((d) => /newer version/.test(d.reason)));
  assert.equal((await st.get('future')).ok, false);
  assert.equal((await st.list()).damaged.find((d) => d.id === 'future').raw.schema, 99);
});
test('readRecord repairs out-of-range config values and trims names', () => {
  const rec = { ...mk(), name: '  ' + 'x'.repeat(200) + '\n' }; rec.config.gameplay.lives = 999; rec.license = { id: 'evil', holder: 'h'.repeat(500), year: 'abc' };
  const r = readRecord(rec); assert.equal(r.ok, true); assert.equal(r.project.config.gameplay.lives, 9); assert.equal(r.project.name.length, 60);
  assert.equal(r.project.license.id, 'all-rights-reserved'); assert.equal(r.project.license.holder.length, 80); assert.ok(Number.isInteger(r.project.license.year));
});
test('project file round trip and rejection of bad files', () => {
  const p = mk({ name: 'Round', license: { id: 'mit', holder: 'Ada', year: 2026 } });
  const r = parseProjectFile(serializeProject(p)); assert.equal(r.ok, true); assert.equal(r.project.name, 'Round'); assert.equal(r.project.license.id, 'mit'); assert.notEqual(r.project.id, p.id); assert.deepEqual(r.project.config, p.config);
  for (const bad of ['{', '[]', '{"format":"x"}', '{"format":"workshop-project","version":9}', '{"format":"workshop-project","version":1,"config":{}}', 'x'.repeat(500000)]) assert.equal(parseProjectFile(bad).ok, false, bad.slice(0, 30));
  const evil = parseProjectFile('{"format":"workshop-project","version":1,"name":"n","__proto__":{"polluted":1},"config":' + JSON.stringify(createDefaultConfig('runner')) + '}');
  assert.equal(evil.ok, true); assert.equal(({}).polluted, undefined); assert.equal('__proto__' in evil.project && Object.keys(evil.project).includes('polluted'), false);
});
test('scene schema: valid documents round-trip and invalid geometry/references are rejected', () => {
  const doc = createSceneDocument('Scene project');
  const valid = validateSceneDocument(doc);
  assert.equal(valid.ok, true); assert.equal(valid.document.scenes[0].objects[0].visible, true);
  const badGeometry = structuredClone(doc); badGeometry.scenes[0].objects[0].transform.width = 0;
  assert.match(validateSceneDocument(badGeometry).errors.join(' '), /invalid transform/);
  const badVisibility = structuredClone(doc); badVisibility.scenes[0].objects[0].visible = 'yes';
  assert.match(validateSceneDocument(badVisibility).errors.join(' '), /invalid visibility/);
  const unknownStart = structuredClone(doc); unknownStart.startSceneId = 'missing-scene';
  assert.match(validateSceneDocument(unknownStart).errors.join(' '), /Start scene id/);
  const executable = structuredClone(doc); executable.scenes[0].objects[0].assetId = 'unknown-asset';
  assert.match(validateSceneDocument(executable).errors.join(' '), /asset that is not supported/);
});
test('scene project: schema 3 saves, duplicates, and imports/exports without changing template projects', async () => {
  const factory = new IDBFactory(), st = createStore(factory);
  const scene = makeSceneProject({ name: 'My scene' });
  assert.equal((await st.save(scene)).ok, true);
  const loaded = await st.get(scene.id); assert.equal(loaded.ok, true); assert.equal(loaded.project.documentType, 'scene');
  const parsed = parseProjectFile(serializeProject(loaded.project));
  assert.equal(parsed.ok, true); assert.equal(parsed.project.documentType, 'scene');
  assert.deepEqual(parsed.project.sceneDoc, loaded.project.sceneDoc);
  const copy = await st.duplicate(scene.id); assert.equal(copy.ok, true); assert.equal(copy.project.documentType, 'scene');
  const legacy = parseProjectFile(serializeProject(mk()));
  assert.equal(legacy.ok, true); assert.equal(legacy.project.documentType, 'template'); assert.equal(legacy.project.template, 'platformer');
  assert.ok((await st.list()).projects.length === 2);
});
test('scene v1 files migrate to v2; physics, player input, event effects, and bounds work', () => {
  const old = createSceneDocument('Old scene'); old.version = 1; delete old.events; delete old.scenes[0].physics;
  const oldObject = old.scenes[0].objects[0]; delete oldObject.role; delete oldObject.animation; delete oldObject.collision.mode;
  const migrated = parseProjectFile(JSON.stringify({ format: 'workshop-project', version: 2, documentType: 'scene', name: 'Old scene', sceneDoc: old }));
  assert.equal(migrated.ok, true); assert.equal(migrated.project.sceneDoc.version, 2); assert.equal(migrated.project.sceneDoc.scenes[0].objects[0].role, 'player');
  const sceneDoc = createSceneDocument(); const scene = sceneDoc.scenes[0]; const state = createRuntimeState(scene);
  const moved = stepScene(scene, state, new Set(['ArrowRight']), .05);
  assert.ok(moved['object-player'].x > state['object-player'].x);
  const physicsScene = structuredClone(scene); physicsScene.objects[0].transform = { x: 0, y: 0, width: 20, height: 20, rotation: 0 };
  physicsScene.objects.push({ id: 'wall', shape: 'rectangle', transform: { x: 30, y: 0, width: 40, height: 40, rotation: 0 }, collision: { enabled: true, shape: 'aabb', mode: 'static' } });
  const blocked = stepScene(physicsScene, createRuntimeState(physicsScene), new Set(['ArrowRight']), .05);
  assert.equal(blocked['object-player'].x, 10, 'solid objects stop player movement');
  physicsScene.objects[1].collision.enabled = false; physicsScene.physics.gravity = 800;
  const floorState = createRuntimeState(physicsScene); floorState['object-player'].y = 519;
  const landed = stepScene(physicsScene, floorState, new Set(), .05);
  assert.equal(landed['object-player'].y, 520); assert.equal(landed['object-player'].grounded, true);
  const jumped = stepScene(physicsScene, landed, new Set(['Space']), .05);
  assert.ok(jumped['object-player'].y < landed['object-player'].y);
  sceneDoc.events.push({ id: 'event-space', sceneId: scene.id, name: 'Hide player', key: 'Space', action: 'toggle-visibility', targetId: 'object-player' });
  assert.equal(validateSceneDocument(sceneDoc).ok, true);
  const result = applySceneKeyEvents(sceneDoc, scene.id, state, 'Space');
  assert.equal(result.state['object-player'].visible, false); assert.deepEqual(result.sounds, []);
});
test('IndexedDB v1 upgrades additively and keeps existing template records readable', async () => {
  const factory = new IDBFactory();
  await new Promise((resolve, reject) => {
    const req = factory.open(DB_NAME, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore('projects', { keyPath: 'id' }); req.result.createObjectStore('meta', { keyPath: 'key' }); };
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result, tx = db.transaction('projects', 'readwrite');
      const legacy = mk(); legacy.schema = 1; delete legacy.documentType;
      tx.objectStore('projects').put(legacy); tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => reject(tx.error);
    };
  });
  const st = createStore(factory);
  const listed = await st.list(); assert.equal(listed.ok, true); assert.equal(listed.projects.length, 1); assert.equal(listed.projects[0].documentType, 'template');
  await new Promise((resolve, reject) => {
    const req = factory.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => { assert.ok(req.result.objectStoreNames.contains('projects')); assert.ok(req.result.objectStoreNames.contains('meta')); assert.ok(req.result.objectStoreNames.contains('sceneAssets')); req.result.close(); resolve(); };
  });
});

// ------------------------------------------------------------ export files
const engine = fs.readFileSync(new URL('../src/export/generated/engine.iife.js', import.meta.url), 'utf8');
test('every template exports a complete file set with a config that validates', () => {
  for (const t of TEMPLATE_LIST) {
    const out = buildGameFiles(mk({ template: t.id, config: createDefaultConfig(t.id), name: `Game ${t.id}` }), engine);
    assert.deepEqual(Object.keys(out.files).sort(), ['LICENSE.txt', 'README.txt', 'config.js', 'config.json', 'engine.js', 'index.html', 'main.js']);
    assert.equal(out.files['engine.js'], engine); assert.ok(out.zipName.endsWith('-game.zip'));
    const box = { window: {} }; vm.runInNewContext(out.files['config.js'], box);
    assert.equal(sanitizeConfig(box.window.WORKSHOP_GAME_CONFIG).ok, true); assert.deepEqual(JSON.parse(out.files['config.json']), JSON.parse(JSON.stringify(box.window.WORKSHOP_GAME_CONFIG))); // (JSON round trip: vm objects have another realm's prototypes)
    assert.ok(out.files['README.txt'].includes(t.controls[0][0]));
  }
});
test('export is safe against hostile titles and makes no external references', () => {
  const cfg = createDefaultConfig('runner'); cfg.title = '</title><script>alert(1)</script>"&'; cfg.description = '<img src=x onerror=alert(1)>';
  const out = buildGameFiles(mk({ template: 'runner', config: cfg, name: '../../etc/passwd' }), engine);
  assert.ok(!out.files['index.html'].includes('<script>alert')); assert.ok(!out.files['index.html'].includes('<img src=x'));
  assert.ok(!/^[./]|\.\./.test(out.folder), out.folder);
  assert.ok(!/(src|href)="https?:/.test(out.files['index.html']));
  assert.ok(!out.files['config.js'].includes('</script'));
  assert.deepEqual([...out.files['index.html'].matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]), ['config.js', 'engine.js', 'main.js']);
  assert.throws(() => buildGameFiles({ ...mk(), config: { bad: 1 } }, engine), /Cannot export/);
});
test('licence text: each choice is written to LICENSE.txt with holder and year; unknown ids fall back safely', () => {
  for (const l of LICENSES) {
    const out = buildGameFiles(mk({ license: { id: l.id, holder: 'Ada Lovelace', year: 2026 } }), engine);
    assert.match(out.files['LICENSE.txt'], /Copyright \(c\) 2026 Ada Lovelace/);
    if (l.id === 'mit') assert.match(out.files['LICENSE.txt'], /Permission is hereby granted/);
    else if (l.url) assert.ok(out.files['LICENSE.txt'].includes(l.url));
    assert.ok(out.files['index.html'].includes(l.label.replace(/&/g, '&amp;')));
  }
  assert.equal(sanitizeLicense({ id: 'made-up' }).id, 'all-rights-reserved');
  assert.match(licenseText({ id: 'mit', holder: '', year: 2026 }, 'G'), /the author of this game/);
});
test('slugify', () => { assert.equal(slugify('My Cool Game!'), 'my-cool-game'); assert.equal(slugify('日本語'), 'game'); assert.equal(slugify('  '), 'game'); });
