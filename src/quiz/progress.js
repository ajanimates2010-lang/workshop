// Local learning progress. Only completed quizzes are recorded.
import { readJSON, writeJSON } from '../storage/safeStorage.js';

const KEY = 'quiz:history';
const MAX = 100;
export const WEAK_MIN_ATTEMPTS = 3;
export const WEAK_BELOW = 0.6;

export function getHistory() {
  const h = readJSON(KEY, []);
  return Array.isArray(h) ? h.filter((a) => a && typeof a.subject === 'string' &&
    typeof a.date === 'string' && Number.isFinite(Date.parse(a.date)) &&
    Number.isInteger(a.total) && a.total > 0 && Number.isInteger(a.answered) &&
    a.answered >= 0 && a.answered <= a.total && Number.isInteger(a.correct) &&
    a.correct >= 0 && a.correct <= a.answered).slice(0, MAX) : [];
}

/** attempt: { date, mode, subject, topics[], difficulty, total, answered, correct, seconds, perTopic } Returns true if saved. */
export function recordAttempt(attempt) {
  const next = [{ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, ...attempt }, ...getHistory()].slice(0, MAX);
  return writeJSON(KEY, next);
}
export function clearProgress() { return writeJSON(KEY, []); }

/** Aggregate answered / correct per subject + topic across all recorded quizzes. */
export function topicTotals(history) {
  const out = {};
  for (const a of history) for (const [topic, t] of Object.entries(a.perTopic || {})) {
    const k = `${a.subject}::${topic}`;
    const e = (out[k] ||= { subject: a.subject, topic, attempted: 0, correct: 0 });
    if (!t || !Number.isInteger(t.attempted) || !Number.isInteger(t.correct) ||
        t.attempted < 0 || t.correct < 0 || t.correct > t.attempted) continue;
    e.attempted += t.attempted; e.correct += t.correct;
  }
  return out;
}

/**
 * status: 'unattempted' (never answered), 'building' (answered, but too few to judge),
 *         'weak' (>= 3 answered and under 60 % correct), 'solid' (>= 3 answered, 60 % or more).
 * A topic that was never attempted is never reported as weak.
 */
export function topicStatus(totals, subject, topic) {
  const t = totals[`${subject}::${topic}`];
  if (!t || t.attempted === 0) return { status: 'unattempted', attempted: 0, correct: 0 };
  if (t.attempted < WEAK_MIN_ATTEMPTS) return { status: 'building', attempted: t.attempted, correct: t.correct };
  return { status: t.correct / t.attempted < WEAK_BELOW ? 'weak' : 'solid', attempted: t.attempted, correct: t.correct };
}

export function recentTopics(history, limit = 6) {
  const seen = [];
  for (const a of history) for (const t of Object.keys(a.perTopic || {})) {
    if (!seen.some((s) => s.subject === a.subject && s.topic === t)) seen.push({ subject: a.subject, topic: t });
  }
  return seen.slice(0, limit);
}

export function overallStats(history) {
  const answered = history.reduce((n, a) => n + a.answered, 0);
  const correct = history.reduce((n, a) => n + a.correct, 0);
  return { quizzes: history.length, answered, correct, accuracy: answered ? correct / answered : null };
}
