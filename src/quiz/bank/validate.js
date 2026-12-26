// Structural and arithmetic checks for the question bank. Used by tests/quiz.test.mjs.
const DIFFS = ['easy', 'medium', 'hard'];
const FORMATS = ['mcq', 'numerical', 'conceptual'];
const norm = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Returns an array of human-readable problems; an empty array means the bank is valid. */
export function validateBank(bank, subjects) {
  const problems = [];
  const bad = (q, msg) => problems.push(`${q.id || '(no id)'}: ${msg}`);
  const ids = new Set(), texts = new Map();

  for (const q of bank) {
    if (!q.id) bad(q, 'missing id');
    if (ids.has(q.id)) bad(q, 'duplicate id');
    ids.add(q.id);
    const subj = subjects.find((s) => s.id === q.subject);
    if (!subj) { bad(q, `unknown subject ${q.subject}`); continue; }
    if (!subj.topics.some((t) => t.name === q.topic)) bad(q, `topic "${q.topic}" is not documented for ${q.subject}`);
    if (!DIFFS.includes(q.difficulty)) bad(q, `bad difficulty ${q.difficulty}`);
    if (!FORMATS.includes(q.format)) bad(q, `bad format ${q.format}`);
    if (!q.question || q.question.length < 10) bad(q, 'question text missing');
    if (!q.explanation || q.explanation.length < 10) bad(q, 'explanation missing');
    const key = norm(q.question);
    if (texts.has(key)) bad(q, `duplicate question text of ${texts.get(key)}`);
    texts.set(key, q.id);

    if (q.format === 'mcq' || q.format === 'conceptual') {
      if (!Array.isArray(q.options) || q.options.length < 3 || q.options.length > 6) bad(q, 'needs 3-6 options');
      else {
        if (new Set(q.options.map((o) => o.trim().toLowerCase())).size !== q.options.length) bad(q, 'duplicate options');
        if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) bad(q, 'answer index out of range');
      }
    } else {
      if (typeof q.unit !== 'string') bad(q, 'numerical question needs a unit string (empty if dimensionless)');
      if (!Number.isFinite(q.answer)) bad(q, 'numerical answer must be a finite number');
      if (!(q.tolerance >= 0)) bad(q, 'tolerance must be >= 0');
      if (typeof q.compute !== 'function') bad(q, 'numerical question needs a compute() check');
      else {
        const got = q.compute();
        const allowed = Math.max(1e-9, Math.abs(q.answer) * Math.max(q.tolerance, 1e-6));
        if (!Number.isFinite(got) || Math.abs(got - q.answer) > allowed) bad(q, `compute() gives ${got} but stored answer is ${q.answer}`);
      }
    }
  }

  for (const s of subjects) {
    const qs = bank.filter((q) => q.subject === s.id);
    if (qs.length < 10) problems.push(`${s.id}: only ${qs.length} questions (need at least 10)`);
    for (const d of DIFFS) if (!qs.some((q) => q.difficulty === d)) problems.push(`${s.id}: no ${d} questions`);
    for (const f of FORMATS) if (!qs.some((q) => q.format === f)) problems.push(`${s.id}: no ${f} questions`);
    if (new Set(qs.map((q) => q.topic)).size < 4) problems.push(`${s.id}: fewer than 4 topics covered`);
    for (const t of s.topics) if (!qs.some((q) => q.topic === t.name)) problems.push(`${s.id}: documented topic "${t.name}" has no questions`);
  }
  return problems;
}
