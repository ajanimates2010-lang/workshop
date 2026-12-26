// Data-layer and redesign foundation tests. Run: node --test tests/m6.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => mem.delete(k), clear: () => mem.clear() };
const events = [];
globalThis.window = { dispatchEvent: (e) => { events.push(e); return true; } };
globalThis.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } };

const { getProfile, saveProfile, cleanName, clearProfile } = await import('../src/storage/profile.js');
const { ACHIEVEMENTS, award, getUnlocked, resetAchievements } = await import('../src/storage/achievements.js');
const { toggleFavourite, isFavourite, getFavourites } = await import('../src/storage/favourites.js');
const { EXAMPLES } = await import('../src/gallery/examples.js');
const { COMPONENTS, applyComponent, forTemplate } = await import('../src/library/components.js');
const { search, groupResults } = await import('../src/search/search.js');
const { PAGES, gameItems, exampleItems, projectItems, templateItems, quizItems, loadAllItems } = await import('../src/search/items.js');
const { NAV, DESTINATIONS } = await import('../src/utils/registry.js');
const { loadPrefs, savePrefs } = await import('../src/storage/prefs.js');
const { CONTENT_PACKS, STARTER_PRACTICE_PACK, getCatalogSubjects, registerContentPacks } = await import('../src/learn/content/index.js');
const { BANK } = await import('../src/quiz/bank/index.js');
const { GAMES, CATEGORIES } = await import('../src/games/registry.js');
const { filterQuestions } = await import('../src/quiz/engine.js');
const { studyTopicKey, getStudyData, getStudyNote, isBookmarked, toggleBookmark, saveStudyNote, serializeStudyBackup } = await import('../src/storage/study.js');
const { sanitizeConfig, createDefaultConfig } = await import('../src/engine/config.js');
const { TEMPLATE_LIST } = await import('../src/engine/templates/index.js');
const { createSim, stepSim } = await import('../src/engine/core.js');
const { createStore, makeRemix, makeProject, serializeProject, parseProjectFile } = await import('../src/storage/projects.js');
const { buildGameFiles } = await import('../src/export/gameFiles.js');
const { getLicense } = await import('../src/export/licenses.js');
import fs from 'node:fs';
const engine = fs.readFileSync(new URL('../src/export/generated/engine.iife.js', import.meta.url), 'utf8');

test('redesign navigation: the five primary destinations have matching canonical routes', () => {
  assert.deepEqual(NAV.map((item) => item.label), ['Learn', 'Arcade', 'Studio', 'Workspace', 'Settings']);
  assert.deepEqual(NAV.map((item) => item.path), ['/learn', '/arcade', '/studio', '/workspace', '/settings']);
  assert.deepEqual(DESTINATIONS.map((item) => item.id), ['learn', 'arcade', 'studio', 'workspace', 'settings']);
  for (const item of NAV) assert.ok(DESTINATIONS.some((destination) => destination.path === item.path), item.label);
});

test('redesign preferences: defaults load and appearance choices persist in local storage', () => {
  mem.clear();
  assert.deepEqual({ ...loadPrefs() }, {
    theme: null, accent: '#22d3ee', density: 'comfortable', font: 'system', background: 'grid',
    backgroundStart: '#0b1020', backgroundEnd: '#152238', onboardingDismissed: false,
  });
  assert.equal(savePrefs({ theme: 'light', accent: '#ef476f', density: 'compact', font: 'mono', background: 'aurora' }).ok, true);
  assert.deepEqual({ ...loadPrefs() }, {
    theme: 'light', accent: '#ef476f', density: 'compact', font: 'mono', background: 'aurora',
    backgroundStart: '#0b1020', backgroundEnd: '#152238', onboardingDismissed: false,
  });
});

test('Learn content packs: starter questions carry a clear provenance and review caveat', () => {
  assert.equal(CONTENT_PACKS.length, 1);
  assert.deepEqual(registerContentPacks(CONTENT_PACKS).rejected, []);
  assert.equal(STARTER_PRACTICE_PACK.curriculum.alignment, 'unmapped');
  assert.equal(STARTER_PRACTICE_PACK.curriculum.boardId, null);
  assert.equal(STARTER_PRACTICE_PACK.curriculum.classLevel, null);
  assert.match(STARTER_PRACTICE_PACK.reviewNote, /No subject teacher has reviewed/);
  assert.equal(BANK.length, 72);
  assert.ok(BANK.every((question) => question.contentPackId === STARTER_PRACTICE_PACK.id));
  assert.ok(BANK.every((question) => question.provenanceId === STARTER_PRACTICE_PACK.provenance[0].id));
  assert.ok(BANK.every((question) => question.catalogSubjectId === question.subject));
  assert.deepEqual(getCatalogSubjects(CONTENT_PACKS).map((subject) => subject.id), ['physics', 'chemistry', 'maths', 'biology']);
});

test('Learn content packs: multiple curricula, chapter resources, and invalid content are handled explicitly', () => {
  const boardPack = structuredClone(STARTER_PRACTICE_PACK);
  boardPack.id = 'reviewed-board-starter';
  boardPack.title = 'Draft Board B starter pack';
  boardPack.curriculum = { id: 'board-b-class-11', label: 'Board B · Class 11 (draft mapping)', boardId: 'board-b', classLevel: 11, alignment: 'draft' };
  boardPack.subjects[0].chapters = [{
    id: 'chapter-a', title: 'Draft chapter mapping', topicIds: [boardPack.subjects[0].topics[0].id],
    resources: [{ id: 'draft-notes', title: 'Draft notes', type: 'notes', provenanceId: 'workshop-authored', reviewStatus: 'draft', body: 'Review before use.' }],
  }];
  const loaded = registerContentPacks([STARTER_PRACTICE_PACK, boardPack]);
  assert.deepEqual(loaded.rejected, []);
  const subjects = getCatalogSubjects(loaded.packs);
  assert.equal(subjects.length, 8);
  assert.equal(subjects.find((subject) => subject.id === 'starter-practice:physics').title, 'Physics');
  assert.equal(subjects.find((subject) => subject.id === 'reviewed-board-starter:physics').chapters.length, 1);
  const secondPackQuestions = BANK.filter((question) => question.subject === 'physics')
    .map((question) => ({ ...question, catalogSubjectId: 'reviewed-board-starter:physics' }));
  const physics = subjects.find((subject) => subject.id === 'reviewed-board-starter:physics');
  assert.equal(filterQuestions(secondPackQuestions, {
    subject: physics.id, topics: physics.topics.map((topic) => topic.name), formats: ['mcq', 'numerical', 'conceptual'], difficulty: 'mixed',
  }).length, 16);

  const invalid = structuredClone(boardPack);
  invalid.subjects[0].chapters[0].resources[0].type = 'executable-code';
  const rejected = registerContentPacks([STARTER_PRACTICE_PACK, invalid]);
  assert.equal(rejected.packs.length, 1);
  assert.match(rejected.rejected[0].errors.join(' '), /type is unsupported/);

  const mismatch = structuredClone(boardPack);
  mismatch.subjects[0].chapters[0].topicIds = ['does-not-exist'];
  const mismatchResult = registerContentPacks([mismatch], { questionSetIds: new Set(['physics', 'chemistry', 'maths', 'biology']) });
  assert.equal(mismatchResult.packs.length, 0);
  assert.match(mismatchResult.rejected[0].errors.join(' '), /references unknown topic/);

  const wrongQuestionSet = structuredClone(boardPack);
  wrongQuestionSet.subjects[0].questionSetId = 'unknown-bank';
  const questionSetResult = registerContentPacks([wrongQuestionSet], { questionSetIds: new Set(['physics', 'chemistry', 'maths', 'biology']) });
  assert.match(questionSetResult.rejected[0].errors.join(' '), /unknown question set/);

  const unreviewedAlignment = structuredClone(boardPack);
  unreviewedAlignment.curriculum.alignment = 'reviewed';
  const reviewResult = registerContentPacks([unreviewedAlignment]);
  assert.match(reviewResult.rejected[0].errors.join(' '), /requires teacher-reviewed or verified/);
});

test('personal study data: bookmarks and bounded topic notes persist, update, and remove safely', () => {
  mem.clear();
  const key = studyTopicKey('starter-practice', 'physics', 'kinematics');
  assert.equal(isBookmarked(key), false);
  assert.deepEqual(toggleBookmark(key), { on: true, saved: true });
  assert.equal(isBookmarked(key), true);
  assert.equal(toggleBookmark(key).on, false);
  assert.equal(isBookmarked(key), false);

  assert.equal(saveStudyNote(key, '  v = u + at  ').saved, true);
  assert.equal(getStudyNote(key), 'v = u + at');
  assert.equal(getStudyData().notes[key].text, 'v = u + at');
  assert.deepEqual(saveStudyNote(key, 'x'.repeat(4001)), { saved: false, reason: 'too-long', max: 4000 });
  assert.equal(saveStudyNote('invalid', 'note').reason, 'invalid-key');
  assert.deepEqual(saveStudyNote(key, '   '), { saved: true, empty: true });
  assert.equal(getStudyNote(key), '');
  saveStudyNote(key, 'formula: v = u + at');
  const backup = JSON.parse(serializeStudyBackup(undefined, '2026-12-23T00:00:00.000Z'));
  assert.equal(backup.format, 'the-workshop-study-backup');
  assert.equal(backup.data.notes[key].text, 'formula: v = u + at');
});

test('Arcade catalog: all eight games are registered for playable routes and the expanded categories', () => {
  assert.equal(GAMES.length, 8);
  assert.equal(new Set(GAMES.map((game) => game.id)).size, GAMES.length);
  assert.ok(GAMES.every((game) => game.title && game.blurb && game.howTo && game.controls.length && game.load));
  assert.deepEqual(CATEGORIES, ['Action', 'Memory', 'Number and Logic', 'Strategy']);
  assert.equal(GAMES.find((game) => game.id === 'connect-four').scoreType, 'record');
  assert.equal(GAMES.find((game) => game.id === 'sudoku').scoreLabel, 'Best time');
  assert.ok(gameItems().some((game) => game.path === '/arcade/connect-four'));
  assert.ok(gameItems().some((game) => game.path === '/arcade/sudoku'));
});

test('profile: name is cleaned, length-limited, persisted; tags cannot be stored', () => {
  assert.equal(getProfile().name, '');
  assert.equal(cleanName('  Ada   <b>Lovelace</b> \n'), 'Ada b Lovelace /b');
  assert.equal(cleanName('x'.repeat(100)).length, 40);
  const r = saveProfile({ name: 'Ada' }); assert.equal(r.saved, true); assert.equal(getProfile().name, 'Ada'); assert.ok(getProfile().createdAt);
  clearProfile(); assert.equal(getProfile().name, '');
  mem.set('workshop:profile', '{broken'); assert.equal(getProfile().name, '');
  mem.delete('workshop:profile');
});
test('achievements: exactly the five specified, idempotent, event fired once, unknown ids ignored, corrupt storage tolerated', () => {
  assert.deepEqual(ACHIEVEMENTS.map((a) => a.title), ['First Quiz Completed', 'First Game Played', 'First Game Created', 'First Game Shared', 'First Remix Created']);
  assert.deepEqual(getUnlocked(), {});
  const a = award('first-quiz'); assert.deepEqual([a.newly, a.saved], [true, true]); assert.equal(events.length, 1); assert.equal(events[0].detail.title, 'First Quiz Completed');
  const b = award('first-quiz'); assert.equal(b.newly, false); assert.equal(events.length, 1);
  assert.equal(award('made-up').known, false); assert.equal(Object.keys(getUnlocked()).length, 1);
  mem.set('workshop:achievements', JSON.stringify({ 'first-quiz': 'yesterday', 'first-remix': 5, junk: 1 }));
  assert.deepEqual(Object.keys(getUnlocked()), ['first-remix']);
  resetAchievements(); assert.deepEqual(getUnlocked(), {});
});
test('achievements: failed storage write is reported as not saved', () => {
  const real = globalThis.localStorage.setItem; globalThis.localStorage.setItem = () => { throw new Error('quota'); };
  const r = award('first-game-created'); globalThis.localStorage.setItem = real;
  assert.equal(r.newly, true); assert.equal(r.saved, false);
});
test('favourites: games, examples and projects share one API; games stay in the arcade list', () => {
  mem.clear();
  assert.equal(toggleFavourite('example:meadow-run').on, true); assert.equal(isFavourite('example:meadow-run'), true);
  assert.equal(toggleFavourite('game:snake').on, true); assert.ok(getFavourites().includes('game:snake'));
  assert.deepEqual(JSON.parse(mem.get('workshop:arcade:favs')), ['snake']);
  assert.equal(toggleFavourite('example:meadow-run').on, false); assert.equal(isFavourite('example:meadow-run'), false);
  mem.set('workshop:favs:items', '"oops"'); assert.deepEqual(getFavourites(), ['game:snake']);
});

test('examples: ids unique, every config valid and warning-free, covers every template, simulates without errors', () => {
  assert.equal(new Set(EXAMPLES.map((e) => e.id)).size, EXAMPLES.length);
  for (const t of TEMPLATE_LIST) assert.ok(EXAMPLES.filter((e) => e.template === t.id).length >= 2, t.id);
  for (const e of EXAMPLES) {
    const r = sanitizeConfig(e.config); assert.equal(r.ok, true, e.id); assert.deepEqual(r.warnings, [], e.id); assert.equal(e.config.title, e.title);
    assert.equal(e.license.id, 'cc0-1.0'); assert.equal(e.author, 'The Workshop');
    const sim = createSim(r.config, 7); for (let i = 0; i < 600; i++) stepSim(sim); assert.ok(Number.isFinite(sim.s.score), e.id);
  }
});
test('library: every component applies cleanly (no warnings), changes only what it says, and fits only its template', () => {
  const cats = new Set(COMPONENTS.map((c) => c.category)); assert.deepEqual([...cats].sort(), ['Backgrounds', 'Characters', 'Colour themes', 'Difficulty', 'Sound']);
  assert.equal(new Set(COMPONENTS.map((c) => c.id)).size, COMPONENTS.length);
  for (const c of COMPONENTS) {
    const tpls = c.templates === 'all' ? TEMPLATE_LIST.map((t) => t.id) : c.templates;
    for (const id of tpls) {
      const base = createDefaultConfig(id), patched = JSON.parse(JSON.stringify(base));
      for (const [p, v] of Object.entries(c.patch)) { const ks = p.split('.'); let o = patched; for (const k of ks.slice(0, -1)) o = o[k]; o[ks.at(-1)] = v; }
      const w = sanitizeConfig(patched); assert.equal(w.ok, true, c.id); assert.deepEqual(w.warnings, [], `${c.id} on ${id}: ${w.warnings}`);
      assert.deepEqual(applyComponent(base, c), w.config, c.id);
      for (const [p, v] of Object.entries(c.patch)) { const ks = p.split('.'); let o = applyComponent(base, c); for (const k of ks) o = o[k]; assert.equal(o, v, `${c.id} ${p}`); }
    }
  }
  const dp = COMPONENTS.find((c) => c.id === 'diff-platformer-easy');
  assert.equal(applyComponent(createDefaultConfig('runner'), dp), null);
  assert.ok(forTemplate('runner').every((c) => c.templates === 'all' || c.templates.includes('runner')));
  const before = createDefaultConfig('platformer'); const snap = JSON.stringify(before); applyComponent(before, dp); assert.equal(JSON.stringify(before), snap, 'input mutated');
});
test('hard difficulty presets stay playable: bots still finish them; puzzle limit is far above the longest solution', async () => {
  const { platformerBot, runnerBot } = await import('./helpers/bots.mjs');
  const apply = (id, comp) => applyComponent(createDefaultConfig(id), COMPONENTS.find((c) => c.id === comp));
  for (const level of ['meadow', 'cliffs']) {
    const cfg = apply('platformer', 'diff-platformer-hard'); cfg.gameplay.level = level; cfg.gameplay.requireAllCoins = false; cfg.gameplay.lives = 9; // the simple bot ignores coins and is clumsy around fast enemies, so this proves the level is passable with hard physics, not that two lives is easy
    const sim = createSim(cfg); for (let i = 0; i < 120 * 150 && sim.s.status === 'playing'; i++) { platformerBot(sim); stepSim(sim); }
    assert.equal(sim.s.status, 'won', `platformer hard ${level}: ${sim.s.status} ${sim.s.reason}`);
  }
  const rcfg = apply('runner', 'diff-runner-hard'); const rs = createSim(rcfg, 5); for (let i = 0; i < 120 * 60 && rs.s.status === 'playing'; i++) { runnerBot(rs); stepSim(rs); }
  assert.equal(rs.s.lives, 2, 'runner hard: bot got hit'); assert.ok(rs.s.dist / 32 > 100);
  assert.equal(COMPONENTS.find((c) => c.id === 'diff-puzzle-hard').patch['gameplay.moveLimit'], 70); // shortest solutions are 2, 5, 10, 14 and 18 moves
});
test('search: ranking, multi-word AND, accents, empty and nonsense queries', () => {
  const items = [
    { id: '1', type: 'game', title: 'Snake', subtitle: 'Action', path: '/a' }, { id: '2', type: 'game', title: 'Snakes and Ladders', path: '/b' },
    { id: '3', type: 'quiz', title: 'Kinematics', subtitle: 'Physics topic · speed and acceleration', path: '/c' }, { id: '4', type: 'page', title: 'Quiz builder', keywords: ['practice'], path: '/d' },
    { id: '5', type: 'example', title: 'Café Run', path: '/e' },
  ];
  assert.deepEqual(search(items, 'snake').map((i) => i.id), ['1', '2']);
  assert.deepEqual(search(items, 'sna').map((i) => i.id), ['1', '2']);
  assert.deepEqual(search(items, 'speed acceleration').map((i) => i.id), ['3']);
  assert.deepEqual(search(items, 'physics kine').map((i) => i.id), ['3']);
  assert.deepEqual(search(items, 'practice').map((i) => i.id), ['4']);
  assert.deepEqual(search(items, 'cafe').map((i) => i.id), ['5']);
  assert.deepEqual(search(items, '   '), []); assert.deepEqual(search(items, 'zzzzqq'), []); assert.deepEqual(search(items, 'snake zzz'), []);
  assert.deepEqual(search(items, '<script>'), []);
  assert.deepEqual(groupResults(search(items, 'quiz')).map((g) => g.type), ['quiz', 'page'].filter((t) => search(items, 'quiz').some((i) => i.type === t)));
  assert.equal(search(Array.from({ length: 100 }, (_, i) => ({ id: String(i), type: 'page', title: `Item ${i}`, path: '/' })), 'item', 10).length, 10);
});
test('search index covers real content: every page, game, template, example, topic; paths look right', async () => {
  const all = await loadAllItems();
  assert.equal(new Set(all.map((i) => i.id)).size, all.length, 'duplicate ids');
  for (const i of all) assert.match(i.path, /^\//, i.id);
  assert.ok(search(all, 'snake').some((i) => i.id === 'game:snake'));
  assert.ok(search(all, 'kinematics').some((i) => i.type === 'quiz'));
  assert.ok(search(all, 'platformer').some((i) => i.type === 'template'));
  assert.ok(search(all, 'meadow').some((i) => i.id === 'example:meadow-run'));
  assert.ok(search(all, 'feedback').some((i) => i.id === 'help:feedback'));
  assert.ok(search(all, 'achievements').some((i) => i.id === 'page:profile'));
  assert.equal(gameItems().length > 5, true); assert.equal(exampleItems().length, EXAMPLES.length);
  const pi = projectItems([{ id: 'abc', name: 'My Cool Runner', template: 'runner', config: { title: 'Zoom' } }, { id: 'scene-1', name: 'My Scene', documentType: 'scene', sceneDoc: {} }]);
  assert.equal(search(pi, 'zoom').length, 1);
  assert.equal(pi.find((item) => item.id === 'project:scene-1').path, '/studio/scene/scene-1');
  assert.equal(search(pi, 'visual scene').length, 1);
  assert.equal((await templateItems()).length, 5); assert.ok((await quizItems()).length > 20);
});

test('remix: new project remembers its source, starts as All rights reserved, is independent, survives save / reload / project file / export', async () => {
  const ex = EXAMPLES[0];
  const rm = makeRemix({ ref: `example:${ex.id}`, title: ex.title, author: ex.author, licenseLabel: getLicense(ex.license.id).label, template: ex.template, config: ex.config }, { holder: 'Ada' });
  assert.equal(rm.remixOf, 'example:meadow-run'); assert.match(rm.remixNote, /Remix of “Meadow Run” by The Workshop \(CC0/); assert.equal(rm.license.holder, 'Ada'); assert.equal(rm.license.id, 'all-rights-reserved');
  rm.config.gameplay.lives = 1; assert.equal(ex.config.gameplay.lives, 5, 'example mutated');
  const st = createStore(new IDBFactory()); assert.equal((await st.save(rm)).ok, true);
  const back = (await st.get(rm.id)).project; assert.equal(back.remixOf, 'example:meadow-run'); assert.equal(back.remixNote, rm.remixNote);
  const pf = parseProjectFile(serializeProject(back)); assert.equal(pf.ok, true); assert.equal(pf.project.remixOf, 'example:meadow-run'); assert.equal(pf.project.remixNote, rm.remixNote);
  const files = buildGameFiles(back, engine).files; assert.match(files['README.txt'], /REMIX\n\s+Remix of “Meadow Run”/); assert.match(files['LICENSE.txt'], /Attribution: Remix of “Meadow Run”/);
  const plain = buildGameFiles(makeProject({ template: 'runner', name: 'x', config: createDefaultConfig('runner') }), engine).files; assert.ok(!/REMIX/.test(plain['README.txt']) && !/Attribution/.test(plain['LICENSE.txt']));
});
test('publish flag: setPublished toggles publishedAt; invalid remixNote is trimmed', async () => {
  const st = createStore(new IDBFactory()); const p = makeProject({ template: 'runner', name: 'P', config: createDefaultConfig('runner') }); p.remixNote = 'x'.repeat(500);
  await st.save(p); assert.equal((await st.get(p.id)).project.remixNote.length, 200); assert.equal((await st.get(p.id)).project.publishedAt, null);
  await st.setPublished(p.id, true); assert.ok((await st.get(p.id)).project.publishedAt > 0);
  await st.setPublished(p.id, false); assert.equal((await st.get(p.id)).project.publishedAt, null);
  assert.equal((await st.setPublished('nope', true)).ok, false);
});
