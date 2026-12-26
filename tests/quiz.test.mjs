import test from 'node:test';
import assert from 'node:assert/strict';
import { BANK, SUBJECTS } from '../src/quiz/bank/index.js';
import { validateBank } from '../src/quiz/bank/validate.js';
import * as E from '../src/quiz/engine.js';
import * as P from '../src/quiz/progress.js';

// mulberry32: good distribution even for consecutive seeds
const seeded = (seed = 1) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const allTopics = (s) => SUBJECTS.find((x) => x.id === s).topics.map((t) => t.name);
const base = (subject, over = {}) => ({ subject, topics: allTopics(subject), difficulty: 'mixed', formats: E.FORMATS, count: 10, ...over });

test('bank: structure, unique ids and question text, documented topics, verified arithmetic', () => {
  const problems = validateBank(BANK, SUBJECTS);
  assert.deepEqual(problems, []);
});
test('bank: every subject has 10+ questions with a mix of difficulties, formats and 4+ topics', () => {
  for (const s of SUBJECTS) {
    const qs = BANK.filter((q) => q.subject === s.id);
    assert.ok(qs.length >= 10, `${s.id} has ${qs.length}`);
    assert.ok(new Set(qs.map((q) => q.difficulty)).size === 3);
    assert.ok(new Set(qs.map((q) => q.format)).size === 3);
    assert.ok(new Set(qs.map((q) => q.topic)).size >= 4);
  }
  console.log(SUBJECTS.map((s) => `${s.id}=${BANK.filter((q) => q.subject === s.id).length}`).join(' '));
});
test('validator really catches problems (so a passing bank means something)', () => {
  const q = BANK.find((x) => x.format === 'numerical');
  const wrongAnswer = { ...q, id: 'x1', question: q.question + ' (copy)', answer: q.answer + 5 };
  assert.ok(validateBank([...BANK, wrongAnswer], SUBJECTS).some((p) => p.startsWith('x1') && /compute/.test(p)));
  const dup = { ...q, id: 'x2' };
  assert.ok(validateBank([...BANK, dup], SUBJECTS).some((p) => /duplicate question text/.test(p)));
  const m = BANK.find((x) => x.format === 'mcq');
  assert.ok(validateBank([...BANK, { ...m, id: 'x3', question: m.question + ' again', answer: 9 }], SUBJECTS).some((p) => /out of range/.test(p)));
  assert.ok(validateBank([...BANK, { ...m, id: 'x4', question: m.question + ' topic', topic: 'Nonsense' }], SUBJECTS).some((p) => /not documented/.test(p)));
});

test('filter: subject, topics, difficulty and formats combine correctly', () => {
  const s = base('physics', { topics: ['Kinematics'], difficulty: 'hard', formats: ['numerical'] });
  const r = E.filterQuestions(BANK, s);
  assert.ok(r.length >= 1 && r.every((q) => q.subject === 'physics' && q.topic === 'Kinematics' && q.difficulty === 'hard' && q.format === 'numerical'));
  assert.equal(E.filterQuestions(BANK, base('physics', { topics: [] })).length, 0);
  assert.equal(E.filterQuestions(BANK, base('physics', { formats: [] })).length, 0);
});
test('build: no duplicates, requested count honoured, options shuffled but correct answer tracked', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { questions } = E.buildQuiz(BANK, base('chemistry', { count: 10 }), seeded(seed));
    assert.equal(questions.length, 10);
    assert.equal(new Set(questions.map((q) => q.id)).size, 10);
    for (const q of questions) if (q.options) {
      const orig = BANK.find((b) => b.id === q.id);
      assert.equal(q.options[q.correctIndex], orig.options[orig.answer], q.id);
      assert.deepEqual([...q.options].sort(), [...orig.options].sort());
    }
  }
});
test('build: correct option position varies across seeds', () => {
  const positions = new Set();
  for (let seed = 1; seed <= 30; seed++) positions.add(E.prepareQuestion(BANK.find((q) => q.id === 'phy-frc-01'), seeded(seed)).correctIndex);
  assert.ok(positions.size >= 3);
});
test('shortfall: reports available count, never pads, and offers the closest alternative', () => {
  const s = base('physics', { topics: ['Thermal Physics'], difficulty: 'hard', count: 10 });
  const b = E.buildQuiz(BANK, s, seeded());
  assert.equal(b.available, 0); assert.equal(b.questions.length, 0); assert.equal(b.shortfall, 10);
  const alts = E.suggestAlternatives(BANK, s, allTopics('physics'));
  assert.ok(alts.length > 0 && alts.every((a) => a.available > 0));
  const s2 = base('physics', { topics: ['Electricity'], count: 10 });
  const b2 = E.buildQuiz(BANK, s2, seeded());
  assert.equal(b2.available, 3); assert.equal(b2.questions.length, 3); assert.equal(b2.shortfall, 7);
  const alts2 = E.suggestAlternatives(BANK, s2, allTopics('physics'));
  assert.equal(alts2[0].id, 'topics'); assert.ok(alts2[0].available >= 10, 'first suggestion meets the requested count');
  assert.equal(E.filterQuestions(BANK, alts2[0].settings).length, alts2[0].available);
});
test('shortfall: no suggestions when nothing more can be offered', () => {
  assert.deepEqual(E.suggestAlternatives(BANK, base('physics'), allTopics('physics')), []);
});

test('parseNumber: plain, decimals, commas, exponent, fractions, trailing units, rejects junk', () => {
  const p = E.parseNumber;
  assert.equal(p('15'), 15); assert.equal(p(' 44.1 '), 44.1); assert.equal(p('84,000'), 84000); assert.equal(p('1e3'), 1000);
  assert.equal(p('3/4'), 0.75); assert.equal(p('40 N'), 40); assert.equal(p('340m/s'), 340); assert.equal(p('2,5'), 2.5); assert.equal(p('−3'), -3);
  assert.equal(p('6.25 %'), 6.25);
  for (const bad of ['', 'abc', '1.5.3', '4 0', '1/0', '12 3', null, undefined]) assert.ok(Number.isNaN(p(bad)), String(bad));
});
test('grade: numerical tolerance, units typed, wrong answers, unanswered', () => {
  const q = { options: null, answer: 44.1, tolerance: 0.01, unit: 'm' };
  assert.equal(E.gradeAnswer(q, '44.1'), true); assert.equal(E.gradeAnswer(q, '44 m'), true); assert.equal(E.gradeAnswer(q, '44.5'), true);
  assert.equal(E.gradeAnswer(q, '45'), false); assert.equal(E.gradeAnswer(q, 'abc'), false); assert.equal(E.gradeAnswer(q, ''), null); assert.equal(E.gradeAnswer(q, undefined), null);
  const exact = { answer: 5, tolerance: 0 };
  assert.equal(E.gradeAnswer(exact, '5'), true); assert.equal(E.gradeAnswer(exact, '5.1'), false);
  const m = { options: ['a', 'b', 'c', 'd'], correctIndex: 2 };
  assert.equal(E.gradeAnswer(m, 2), true); assert.equal(E.gradeAnswer(m, 0), false); assert.equal(E.gradeAnswer(m, undefined), null);
  assert.equal(E.gradeAnswer(m, 0), false);
});
test('grade: every numerical bank answer is accepted when typed exactly, and rejected when wrong by 10%', () => {
  for (const q of BANK.filter((x) => x.format === 'numerical')) {
    assert.equal(E.gradeAnswer(q, E.formatNumber(q.answer)), true, q.id);
    assert.equal(E.gradeAnswer(q, String(q.answer * 1.1 + 1)), false, q.id);
  }
});
test('grade: the stored correct option is graded correct for every prepared choice question (many shuffles)', () => {
  for (const q of BANK.filter((x) => x.options)) for (let seed = 1; seed <= 5; seed++) {
    const p = E.prepareQuestion(q, seeded(seed));
    assert.equal(E.gradeAnswer(p, p.correctIndex), true, q.id);
    assert.equal(E.gradeAnswer(p, (p.correctIndex + 1) % p.options.length), false, q.id);
  }
});
test('summarize: score, accuracy, unanswered and per-topic stats', () => {
  const qs = [
    { id: 'a', topic: 'T1', options: ['x', 'y'], correctIndex: 0 }, { id: 'b', topic: 'T1', options: ['x', 'y'], correctIndex: 1 },
    { id: 'c', topic: 'T2', answer: 10, tolerance: 0.01 }, { id: 'd', topic: 'T2', options: ['x', 'y'], correctIndex: 0 },
  ];
  const s = E.summarize(qs, [0, 0, '10', undefined]);
  assert.equal(s.total, 4); assert.equal(s.answered, 3); assert.equal(s.correct, 2); assert.equal(s.wrong, 1); assert.equal(s.unanswered, 1);
  assert.ok(Math.abs(s.accuracy - 2 / 3) < 1e-9);
  assert.deepEqual(s.perTopic, { T1: { attempted: 2, correct: 1 }, T2: { attempted: 1, correct: 1 } });
  assert.equal(E.summarize(qs, []).accuracy, 0);
});
test('challenge score and clock formatting', () => {
  assert.deepEqual(E.challengeScore({ correct: 7, remainingSec: 95 }), { base: 70, bonus: 9, total: 79 });
  assert.deepEqual(E.challengeScore({ correct: 3, remainingSec: -4 }), { base: 30, bonus: 0, total: 30 });
  assert.equal(E.fmtClock(125), '2:05'); assert.equal(E.fmtClock(-3), '0:00'); assert.equal(E.formatNumber(0.1 + 0.2), '0.3');
});

test('progress: unattempted topics are never weak; weak needs 3+ answers under 60%', () => {
  const hist = [
    { subject: 'physics', perTopic: { Kinematics: { attempted: 2, correct: 0 }, Electricity: { attempted: 3, correct: 1 } }, answered: 5, correct: 1 },
    { subject: 'physics', perTopic: { Kinematics: { attempted: 1, correct: 0 } }, answered: 1, correct: 0 },
    { subject: 'maths', perTopic: { Algebra: { attempted: 4, correct: 4 } }, answered: 4, correct: 4 },
  ];
  const t = P.topicTotals(hist);
  assert.equal(P.topicStatus(t, 'physics', 'Thermal Physics').status, 'unattempted');
  assert.equal(P.topicStatus(t, 'chemistry', 'Chemical Bonding').status, 'unattempted');
  assert.equal(P.topicStatus(t, 'physics', 'Kinematics').status, 'weak');
  assert.equal(P.topicStatus(t, 'physics', 'Electricity').status, 'weak');
  assert.equal(P.topicStatus(t, 'maths', 'Algebra').status, 'solid');
  const few = P.topicTotals([{ subject: 'biology', perTopic: { 'Cell Biology': { attempted: 2, correct: 0 } } }]);
  assert.equal(P.topicStatus(few, 'biology', 'Cell Biology').status, 'building', 'too little data to call weak');
  assert.deepEqual(P.overallStats(hist), { quizzes: 3, answered: 10, correct: 5, accuracy: 0.5 });
  assert.equal(P.overallStats([]).accuracy, null);
  assert.deepEqual(P.recentTopics(hist).map((x) => x.topic), ['Kinematics', 'Electricity', 'Algebra']);
});
