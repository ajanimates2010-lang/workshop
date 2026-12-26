// Small constructors that keep the bank files readable.
// mcq / conceptual: `answer` is the index of the correct option in `options` (options are shuffled when a quiz is built).
// numerical: `answer` is the expected value; `compute` recalculates it from the givens so tests can verify the arithmetic.
const base = (id, topic, difficulty, format, question, explanation) => ({ id, topic, difficulty, format, question, explanation, reviewStatus: 'author-checked' });

export const mcq = (id, topic, difficulty, question, options, answer, explanation) =>
  ({ ...base(id, topic, difficulty, 'mcq', question, explanation), options, answer });

export const conceptual = (id, topic, difficulty, question, options, answer, explanation) =>
  ({ ...base(id, topic, difficulty, 'conceptual', question, explanation), options, answer });

export const numerical = (id, topic, difficulty, question, unit, answer, compute, explanation, tolerance = 0.01) =>
  ({ ...base(id, topic, difficulty, 'numerical', question, explanation), unit, answer, compute, tolerance });
