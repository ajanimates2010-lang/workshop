import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { BANK, SUBJECTS } from '../src/quiz/bank/index.js';
import { generatedQuestions, questionPool, seededRandom } from '../src/quiz/generator.js';
import { buildQuiz, filterQuestions, gradeAnswer, prepareQuestion } from '../src/quiz/engine.js';
import { generateSudoku, countSolutions, conflicts, wrongEntries, isSolved } from '../src/games/logic/sudoku.js';
import { createDefaultConfig, sanitizeConfig } from '../src/engine/config.js';
import { createSceneDocument, validateSceneDocument } from '../src/studio/scene/schema.js';
import { createRuntimeState, stepScene, applySceneKeyEvents } from '../src/studio/scene/runtime.js';
import { createStore, makeProject, makeSceneProject, parseProjectFile, readRecord } from '../src/storage/projects.js';
import { getBest, getAllScores, getAllStats, submitScore, bumpStat } from '../src/storage/arcade.js';
import { getRecent } from '../src/storage/recent.js';
import { getHistory, topicTotals, overallStats } from '../src/quiz/progress.js';

const subjects = SUBJECTS.map((s) => s.id);
const settings = (subject, extra = {}) => ({
  subject, topics: SUBJECTS.find((s) => s.id === subject).topics.map((t) => t.name),
  difficulty: 'mixed', formats: ['mcq', 'numerical', 'conceptual'], count: 40, source: 'generated', ...extra,
});

for (const subject of subjects) {
  test(`generator: ${subject} covers every topic, format and difficulty with valid answers`, () => {
    const qs = generatedQuestions(subject, 25, 12345);
    const ids = new Set();
    for (const q of qs) {
      assert.ok(!ids.has(q.id), q.id); ids.add(q.id);
      assert.equal(q.subject, subject);
      assert.ok(q.question.length > 10 && q.explanation.length > 10, q.id);
      assert.ok(['easy', 'medium', 'hard'].includes(q.difficulty));
      if (q.options) {
        assert.equal(new Set(q.options).size, 4, q.id);
        assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, q.id);
        const prepared = prepareQuestion(q, seededRandom(q.id));
        assert.equal(prepared.options[prepared.correctIndex], q.options[q.answer], q.id);
        assert.equal(gradeAnswer(prepared, prepared.correctIndex), true, q.id);
        assert.equal(gradeAnswer(prepared, (prepared.correctIndex + 1) % 4), false, q.id);
      } else {
        assert.ok(Number.isFinite(q.answer), q.id);
        assert.equal(q.compute(), q.answer, q.id);
        assert.equal(gradeAnswer(q, String(q.answer)), true, q.id);
        assert.equal(gradeAnswer(q, String(q.answer + Math.max(2, Math.abs(q.answer) * .1))), false, q.id);
      }
    }
    for (const topic of settings(subject).topics) {
      for (const difficulty of ['easy', 'medium', 'hard']) {
        for (const format of ['mcq', 'numerical', 'conceptual']) {
          assert.ok(qs.some((q) => q.topic === topic && q.difficulty === difficulty && q.format === format),
            `${subject}: ${topic}, ${difficulty}, ${format}`);
        }
      }
    }
  });
}

test('generator: seeds reproduce sets and change generated material', () => {
  const a = generatedQuestions('physics', 10, 11);
  const b = generatedQuestions('physics', 10, 11);
  const c = generatedQuestions('physics', 10, 12);
  const signature = (qs) => qs.map(({ id, question, options, answer }) => ({ id, question, options, answer }));
  assert.deepEqual(signature(a), signature(b));
  assert.notDeepEqual(a.map((q) => q.question), c.map((q) => q.question));
  const s = settings('physics');
  assert.deepEqual(signature(buildQuiz(a, s, seededRandom(7)).questions), signature(buildQuiz(b, s, seededRandom(7)).questions));
});

test('generator: no repeated problems when numerical and choice versions are both selected', () => {
  const s = settings('maths', { count: 200 });
  const pool = questionPool(BANK, s, 55);
  const { questions, available } = buildQuiz(pool, s, seededRandom(55));
  assert.equal(questions.length, 200);
  assert.ok(available >= 200);
  assert.equal(new Set(questions.map((q) => q.sourceKey || q.id)).size, questions.length);
  assert.equal(new Set(questions.map((q) => q.question)).size, questions.length);
});

test('generator: source and filters are respected and shortages are reported', () => {
  const s = settings('biology', { topics: ['Cell Biology'], formats: ['conceptual'], difficulty: 'hard', count: 200 });
  const generated = questionPool(BANK, s, 8);
  assert.ok(generated.every((q) => q.source === 'generated'));
  const result = buildQuiz(generated, s, seededRandom(8));
  assert.ok(result.questions.length > 0 && result.shortfall > 0);
  assert.ok(result.questions.every((q) => q.topic === 'Cell Biology' && q.difficulty === 'hard' && q.format === 'conceptual'));
  assert.equal(result.shortfall, s.count - result.questions.length);
  const bank = questionPool(BANK, { ...s, source: 'bank' }, 8);
  assert.ok(bank.every((q) => q.subject === 'biology' && q.source !== 'generated'));
  assert.equal(filterQuestions(generated, { ...s, topics: [] }).length, 0);
});

test('generator: selected numerical formulas agree with independent calculations', () => {
  const checks = [
    ['physics', /A net force accelerates a (\d+) kg object at (\d+) m\/s²/, (a, b) => a * b],
    ['physics', /Resistors of (\d+) Ω and (\d+) Ω are connected in parallel/, (a, b) => a * b / (a + b)],
    ['maths', /Solve for x: (\d+)x \+ (\d+) = (\d+)/, (a, b, c) => (c - b) / a],
    ['maths', /A bag contains (\d+) red and (\d+) blue counters/, (a, b) => a / (a + b)],
    ['chemistry', /A solution contains (\d+) g NaOH in (\d+) L/, (a, b) => a / 40 / b],
    ['chemistry', /An ideal gas has volume (\d+) L at (\d+) atm/, (a) => a / 2],
    ['biology', /A heart pumps (\d+) mL per beat at (\d+) beats per minute/, (a, b) => a * b / 1000],
    ['biology', /A bag has (\d+) red and (\d+) blue counters/, null],
  ];
  for (const [subject, pattern, calculate] of checks.filter((x) => x[2])) {
    const qs = generatedQuestions(subject, 15, 42).filter((q) => q.format === 'numerical' && pattern.test(q.question));
    assert.ok(qs.length > 0, String(pattern));
    for (const q of qs) {
      const values = q.question.match(pattern).slice(1).map(Number);
      assert.ok(Math.abs(q.answer - calculate(...values)) <= .0005 + 1e-9, q.question);
    }
  }
});

test('generator: inverse electricity reasoning has the correct factor', () => {
  const qs = generatedQuestions('physics', 10, 19).filter((q) =>
    q.format === 'conceptual' && q.question.includes('resistance') && q.question.includes('voltage is constant'));
  assert.ok(qs.length > 0);
  for (const q of qs) {
    const factor = q.question.match(/multiplied by (\d+)(?![\d/])/);
    const second = q.question.match(/then by (\d+)/);
    if (factor) assert.equal(q.options[q.answer], `The factor is 1/${Number(factor[1]) * Number(second?.[1] || 1)}`, q.question);
    else {
      const inverse = q.question.match(/multiplied by 1\/(\d+)/);
      assert.ok(inverse, q.question);
      assert.equal(q.options[q.answer], `The factor is ${inverse[1]}`);
    }
  }
});

test('sudoku: wrong values are marked even without duplicate digits', () => {
  const { solution, puzzle } = generateSudoku('hard', seededRandom(42));
  const index = puzzle.indexOf(0);
  assert.ok(index >= 0);
  const board = Array(81).fill(0);
  board[index] = solution[index] % 9 + 1;
  assert.equal(conflicts(board).size, 0);
  assert.deepEqual([...wrongEntries(board, solution)], [index]);
  board[index] = solution[index];
  assert.equal(wrongEntries(board, solution).size, 0);
  assert.equal(isSolved(solution, solution), true);
});

test('sudoku: invalid inputs and contradictory filled boards have no solutions', () => {
  const { solution } = generateSudoku('easy', seededRandom(3));
  const bad = solution.slice(); bad[0] = bad[1];
  assert.equal(countSolutions(bad), 0);
  assert.equal(countSolutions([]), 0);
  assert.equal(countSolutions(Array(81).fill(10)), 0);
  assert.equal(countSolutions(solution, 0), 0);
  assert.equal(countSolutions(solution), 1);
});

test('imports: inherited template names and malformed scenes are rejected without throwing', () => {
  for (const template of ['__proto__', 'constructor', 'toString', null, {}]) {
    const raw = { format: 'workshop-game', version: 1, template };
    assert.equal(sanitizeConfig(raw).ok, false);
    assert.equal(parseProjectFile(JSON.stringify({ format: 'workshop-project', version: 1, config: raw })).ok, false);
  }
  for (const patch of [{ name: 42 }, { name: null }, { appearance: { fill: null, stroke: 7, opacity: 1 } }, { collision: null }]) {
    const doc = createSceneDocument();
    Object.assign(doc.scenes[0].objects[0], patch);
    assert.equal(validateSceneDocument(doc).ok, false);
    assert.equal(parseProjectFile(JSON.stringify({ format: 'workshop-project', version: 3, documentType: 'scene', sceneDoc: doc })).ok, false);
  }
  assert.equal(readRecord({ id: 'bad', template: 'constructor' }).ok, false);
  assert.throws(() => createDefaultConfig('constructor'), /Unknown template/);
});

test('scene runtime: movement, bounds, event scope and visibility', () => {
  const doc = createSceneDocument(), scene = doc.scenes[0], id = scene.objects[0].id;
  const initial = createRuntimeState(scene);
  const moved = stepScene(scene, initial, new Set(['ArrowRight']), .05);
  assert.ok(moved[id].x > initial[id].x);
  assert.equal(initial[id].x, scene.objects[0].transform.x, 'does not mutate input');
  const edge = { ...initial, [id]: { ...initial[id], x: scene.viewport.width - 1 } };
  assert.equal(stepScene(scene, edge, new Set(['ArrowRight']), 100)[id].x, scene.viewport.width - scene.objects[0].transform.width);
  doc.events = [
    { sceneId: scene.id, key: 'Space', action: 'toggle-visibility', targetId: id },
    { sceneId: scene.id, key: 'Space', action: 'play-tone', frequency: 440, duration: 180 },
    { sceneId: 'another', key: 'Space', action: 'move-by', targetId: id, dx: 99, dy: 99 },
  ];
  const result = applySceneKeyEvents(doc, scene.id, initial, 'Space');
  assert.equal(result.state[id].visible, false);
  assert.equal(initial[id].visible, true);
  assert.equal(result.state[id].x, initial[id].x);
  assert.deepEqual(result.sounds, [{ frequency: 440, duration: 180 }]);
});

test('scene validation: rejects duplicate players and cross-scene event targets', () => {
  const doc = createSceneDocument(), scene = doc.scenes[0];
  const copy = structuredClone(scene.objects[0]); copy.id = 'other-player';
  scene.objects.push(copy);
  assert.equal(validateSceneDocument(doc).ok, false);
  copy.role = 'none';
  doc.events.push({ id: 'event-1', sceneId: scene.id, key: 'Space', action: 'toggle-visibility', targetId: 'missing' });
  assert.equal(validateSceneDocument(doc).ok, false);
});

test('storage: duplicate preserves remix attribution for both project types', async () => {
  const store = createStore(new IDBFactory());
  const template = makeProject({ template: 'runner', name: 'Run', config: createDefaultConfig('runner'), remixOf: 'example-1', remixNote: 'Original credit' });
  const scene = makeSceneProject({ name: 'Scene', remixOf: 'example-2', remixNote: 'Scene credit' });
  try {
    for (const project of [template, scene]) {
      assert.equal((await store.save(project)).ok, true);
      const copy = await store.duplicate(project.id);
      assert.equal(copy.ok, true);
      assert.notEqual(copy.project.id, project.id);
      assert.equal(copy.project.remixNote, project.remixNote);
      assert.equal((await store.get(copy.project.id)).project.remixOf, project.remixOf);
    }
  } finally { await store.close(); }
});

test('grading: units must match when supplied, including fractions and powers', () => {
  const q = { answer: .5, unit: 'm/s²', tolerance: 0 };
  assert.equal(gradeAnswer(q, '1/2'), true);
  assert.equal(gradeAnswer(q, '1/2 m/s^2'), true);
  assert.equal(gradeAnswer(q, '0.5 m/s²'), true);
  assert.equal(gradeAnswer(q, '0.5 kg'), false);
  assert.equal(gradeAnswer({ answer: 5, unit: '', tolerance: 0 }, '5 N'), false);
  assert.equal(gradeAnswer({ answer: 2, unit: 'mol/L', tolerance: 0 }, '2 mol/L'), true);
  assert.equal(gradeAnswer({ answer: 3, unit: 'J/(kg·°C)', tolerance: 0 }, '3 J/(kg·°C)'), true);
});

test('storage: malformed local data is ignored without crashing or polluting prototypes', () => {
  const memory = new Map([
    ['workshop:arcade:scores', '{"constructor":{"polluted":{"value":7}},"snake":{"easy":{"value":12},"hard":null}}'],
    ['workshop:arcade:stats', '{"tictactoe:easy":{"w":1,"l":0,"d":0},"bad":null}'],
    ['workshop:recent', '[null,{"id":"bad","title":"bad","zone":"x","path":"//example.com"},{"id":"ok","title":"OK","zone":"Learn","path":"/learn"}]'],
    ['workshop:quiz:history', '[null,{"subject":"physics","date":"bad"},{"id":"a","subject":"physics","date":"2026-01-01","total":2,"answered":1,"correct":1,"perTopic":{"Kinematics":{"attempted":1,"correct":1}}}]'],
  ]);
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) } });
  try {
    assert.equal(getBest('snake', 'easy'), 12);
    assert.deepEqual(Object.keys(getAllScores()), ['snake']);
    assert.equal(Object.polluted, undefined);
    assert.equal(submitScore('constructor', 'easy', 3).saved, false);
    assert.equal(submitScore('snake', 'easy', NaN).saved, false);
    assert.equal(bumpStat('tictactoe', 'easy', 'bad'), false);
    assert.equal(getAllStats()['tictactoe:easy'].w, 1);
    assert.equal(getRecent().length, 1);
    const history = getHistory();
    assert.equal(history.length, 1);
    assert.equal(overallStats(history).correct, 1);
    assert.equal(topicTotals(history)['physics::Kinematics'].attempted, 1);
    memory.set('workshop:arcade:scores', 'null');
    assert.deepEqual(getAllScores(), {});
  } finally {
    if (previous === undefined) delete globalThis.localStorage;
    else Object.defineProperty(globalThis, 'localStorage', previous);
  }
});

test('storage: project limit applies to duplicates and existing projects remain readable', async () => {
  const factory = new IDBFactory(), store = createStore(factory);
  const project = makeProject({ template: 'runner', name: 'Run', config: createDefaultConfig('runner') });
  try {
    assert.equal((await store.save(project)).ok, true);
    const db = await new Promise((resolve, reject) => {
      const request = factory.open('workshop-projects', 2);
      request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction('projects', 'readwrite'), table = tx.objectStore('projects');
      for (let i = 1; i < 500; i++) table.put({ ...project, id: `fixture-${i}` });
      tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
    });
    db.close();
    const duplicate = await store.duplicate(project.id);
    assert.equal(duplicate.ok, false);
    assert.match(duplicate.error, /limit/i);
    assert.equal((await store.get(project.id)).ok, true);
    assert.equal((await store.list()).projects.length, 500);
  } finally { await store.close(); }
});
