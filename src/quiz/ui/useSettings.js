import { useMemo, useState } from 'react';
import { BANK, SUBJECTS, getSubject } from '../bank/index.js';
import { FORMATS, MAX_QUESTIONS, filterQuestions, suggestAlternatives } from '../engine.js';
import { questionPool } from '../generator.js';

export const topicNames = (subjectId) => getSubject(subjectId).topics.map((t) => t.name);
const newSeed = () => Math.floor(Math.random() * 1000000000);

export function defaultSettings(subject = 'physics') {
  return { subject, topics: topicNames(subject), difficulty: 'mixed', formats: FORMATS, count: 10, source: 'mixed' };
}

/** Holds quiz/worksheet settings and derives how many bank questions match. */
export function useSettings(initial) {
  const [settings, setSettings] = useState(() => ({ ...defaultSettings(initial?.subject), ...initial }));
  const [countText, setCountText] = useState(String(settings.count));
  const [seed, setSeed] = useState(newSeed);
  const parsed = Number(countText);
  const countError = !/^\d+$/.test(countText.trim()) || parsed < 1 || parsed > MAX_QUESTIONS ? `Enter a whole number from 1 to ${MAX_QUESTIONS}.` : '';
  const effective = useMemo(() => ({ ...settings, count: countError ? settings.count : parsed }), [settings, parsed, countError]);
  const pool = useMemo(() => questionPool(BANK, effective, seed), [effective.subject, effective.count, effective.source, seed]);
  const matches = useMemo(() => filterQuestions(pool, effective), [pool, effective]);
  const alternatives = useMemo(
    () => (matches.length < effective.count ? suggestAlternatives(pool, effective, topicNames(effective.subject)) : []),
    [pool, matches, effective],
  );

  const update = (patch) => setSettings((s) => ({ ...s, ...patch }));
  const setSubject = (subject) => { setSettings((s) => ({ ...s, subject, topics: topicNames(subject) })); };
  const setCount = (n) => { setCountText(String(n)); setSettings((s) => ({ ...s, count: n })); };
  const apply = (next) => { setSettings(next); setCountText(String(next.count)); };

  const refresh = () => setSeed(newSeed());
  return { settings: effective, update, setSubject, countText, setCountText, setCount, countError, available: matches.length, alternatives, apply, pool, seed, setSeed, refresh, SUBJECTS };
}
