// Pure quiz logic: filtering, building, grading, scoring, shortfall handling.
export const FORMATS = ['mcq', 'numerical', 'conceptual'];
export const FORMAT_LABEL = { mcq: 'Multiple choice', numerical: 'Numerical', conceptual: 'Conceptual' };
export const DIFFICULTIES = ['easy', 'medium', 'hard'];
export const DIFFICULTY_CHOICES = ['mixed', ...DIFFICULTIES];
export const MAX_QUESTIONS = 200;

export function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * settings: { subject, topics: string[], difficulty: 'mixed'|'easy'|'medium'|'hard', formats: string[], count }
 * Nothing is "all by default" here: an empty topics / formats array matches nothing.
 */
export function filterQuestions(bank, s) {
  const seen = new Set();
  return bank.filter((q) =>
    (q.catalogSubjectId ?? q.subject) === s.subject &&
    s.topics.includes(q.topic) &&
    s.formats.includes(q.format) &&
    (s.difficulty === 'mixed' || q.difficulty === s.difficulty)).filter((q) => {
      // Numerical and multiple-choice versions of the same problem count once.
      const key = q.sourceKey || q.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/** Shuffle option order and remember where the correct option moved to. */
export function prepareQuestion(q, rng = Math.random) {
  if (!q.options) return { ...q };
  const order = shuffle(q.options.map((_, i) => i), rng);
  return { ...q, options: order.map((i) => q.options[i]), correctIndex: order.indexOf(q.answer) };
}

export function buildQuiz(bank, settings, rng = Math.random) {
  const matches = filterQuestions(bank, settings);
  const picked = shuffle(matches, rng).slice(0, settings.count).map((q) => prepareQuestion(q, rng));
  return { questions: picked, requested: settings.count, available: matches.length, shortfall: Math.max(0, settings.count - matches.length) };
}

/**
 * When the filters match too few questions, list relaxations of the settings with how many questions each would give.
 * The first entry is the closest valid alternative: the smallest relaxation that meets the requested count, or, if none does,
 * the one that gives the most questions.
 */
export function suggestAlternatives(bank, settings, allTopics) {
  const here = filterQuestions(bank, settings).length;
  const cands = [];
  const add = (id, label, patch) => {
    const st = { ...settings, ...patch };
    const available = filterQuestions(bank, st).length;
    if (available > here) cands.push({ id, label, settings: st, available });
  };
  if (settings.difficulty !== 'mixed') add('difficulty', 'Include all difficulties', { difficulty: 'mixed' });
  if (settings.formats.length < FORMATS.length) add('formats', 'Include all question formats', { formats: FORMATS });
  if (settings.topics.length < allTopics.length) add('topics', 'Include all topics', { topics: allTopics });
  add('all', 'Include all difficulties, formats and topics', { difficulty: 'mixed', formats: FORMATS, topics: allTopics });
  // Drop suggestions whose resulting settings are identical to an earlier one (e.g. "all" when only topics differ).
  const unique = cands.filter((c, i) => cands.findIndex((d) => JSON.stringify(d.settings) === JSON.stringify(c.settings)) === i);
  const meets = unique.filter((c) => c.available >= settings.count).sort((a, b) => a.available - b.available);
  const rest = unique.filter((c) => c.available < settings.count).sort((a, b) => b.available - a.available);
  return [...meets, ...rest];
}

// ---------- Grading ----------
/** Parses "12.5", "1,200", "1e3", "3/4", or a number followed by a unit ("40 N"). Returns NaN when it is not a number. */
function parseQuantity(text) {
  if (typeof text === 'number') return { value: text, unit: '' };
  let t = String(text ?? '').trim().replace(/[−–]/g, '-');
  if (!t) return { value: NaN, unit: '' };
  t = /^[-+]?\d{1,3}(,\d{3})+(\.\d+)?/.test(t) ? t.replace(/,/g, '') : t.replace(',', '.');
  const frac = t.match(/^([-+]?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
  const m = t.match(/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/i);
  const match = frac || m;
  if (!match) return { value: NaN, unit: '' };
  const unit = t.slice(match[0].length).trim();
  if (unit && !/^(?:[A-Za-zµΩ°%/²³·()\s-]|\^[23])+$/.test(unit)) return { value: NaN, unit: '' };
  const value = frac ? (Number(frac[2]) ? Number(frac[1]) / Number(frac[2]) : NaN) : Number(match[0]);
  return { value, unit };
}
export const parseNumber = (text) => parseQuantity(text).value;
const unitKey = (unit) => String(unit || '').replace(/\s/g, '').replace(/\^2/g, '²').replace(/\^3/g, '³');

/** response: option index (mcq/conceptual) or text (numerical). Returns null when unanswered. */
export function isAnswered(q, response) {
  if (q.options) return Number.isInteger(response);
  return response !== undefined && response !== null && String(response).trim() !== '';
}

export function gradeAnswer(q, response) {
  if (!isAnswered(q, response)) return null;
  if (q.options) return response === q.correctIndex;
  const { value: x, unit } = parseQuantity(response);
  if (!Number.isFinite(x)) return false;
  if (unit && unitKey(unit) !== unitKey(q.unit)) return false;
  const tol = q.tolerance ?? 0.01;
  return Math.abs(x - q.answer) <= Math.max(q.absoluteTolerance || 0, q.answer === 0 ? 1e-9 : Math.abs(q.answer) * tol) + 1e-12;
}

export function formatNumber(n) { return String(Number(Number(n).toPrecision(12))); }
export const answerText = (q) => (q.options ? q.options[q.correctIndex] : `${formatNumber(q.answer)}${q.unit ? ` ${q.unit}` : ''}`);
export const responseText = (q, r) => (!isAnswered(q, r) ? 'No answer' : q.options ? q.options[r] : String(r).trim());

// ---------- Scoring ----------
/** Score = correct / total. Accuracy = correct / answered. Unanswered questions are not counted as wrong in accuracy. */
export function summarize(questions, responses) {
  const flags = questions.map((q, i) => gradeAnswer(q, responses[i]));
  const total = questions.length;
  const answered = flags.filter((f) => f !== null).length;
  const correct = flags.filter((f) => f === true).length;
  const perTopic = {};
  questions.forEach((q, i) => {
    if (flags[i] === null) return;
    const t = (perTopic[q.topic] ||= { attempted: 0, correct: 0 });
    t.attempted++; if (flags[i]) t.correct++;
  });
  return { flags, total, answered, correct, wrong: answered - correct, unanswered: total - answered, accuracy: answered ? correct / answered : 0, perTopic };
}

/** Challenge points: 10 per correct answer, plus 1 bonus point per 10 full seconds left on the clock. */
export function challengeScore({ correct, remainingSec }) {
  const bonus = Math.floor(Math.max(0, remainingSec) / 10);
  return { base: correct * 10, bonus, total: correct * 10 + bonus };
}
export const challengeSeconds = (count, perQuestion) => count * perQuestion;
export const fmtClock = (sec) => { const s = Math.max(0, Math.round(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
