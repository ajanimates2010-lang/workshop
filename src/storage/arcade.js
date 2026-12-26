import { readJSON, writeJSON } from './safeStorage.js';
import { trackRecent } from './recent.js';

const safeId = (id) => typeof id === 'string' && /^[a-z0-9-]+$/.test(id) && !Object.hasOwn(Object.prototype, id);
// ---- High scores: { [gameId]: { [difficulty]: { value, date } } } ----
const scores = () => {
  const raw = readJSON('arcade:scores', {}), clean = {};
  for (const [game, modes] of Object.entries(raw)) {
    if (!safeId(game) || !modes || typeof modes !== 'object') continue;
    for (const [mode, entry] of Object.entries(modes)) {
      if (!safeId(mode) || !entry || !Number.isFinite(entry.value) || entry.value < 0) continue;
      (clean[game] ||= {})[mode] = entry;
    }
  }
  return clean;
};

export const getBest = (gameId, diff) => scores()[gameId]?.[diff]?.value ?? null;
export const getAllScores = () => scores();

/** better: 'high' | 'low'. Returns { isNew, best, saved }. saved=false means storage failed. */
export function submitScore(gameId, diff, value, better = 'high') {
  if (!safeId(gameId) || !safeId(diff) || !Number.isFinite(value) || value < 0) {
    return { isNew: false, best: null, saved: false };
  }
  const all = scores();
  const prev = all[gameId]?.[diff]?.value;
  const beats = prev == null || (better === 'high' ? value > prev : value < prev);
  if (!beats) return { isNew: false, best: prev, saved: true };
  all[gameId] = { ...(all[gameId] || {}), [diff]: { value, date: new Date().toISOString() } };
  return { isNew: true, best: value, saved: writeJSON('arcade:scores', all) };
}

// ---- Win/loss/draw records (Tic-Tac-Toe) ----
const stats = () => {
  const raw = readJSON('arcade:stats', {}), clean = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!/^[a-z0-9-]+:[a-z0-9-]+$/.test(key) || !value ||
        !['w', 'l', 'd'].every((k) => Number.isInteger(value[k]) && value[k] >= 0)) continue;
    clean[key] = value;
  }
  return clean;
};
export const getStats = (gameId, diff) => stats()[`${gameId}:${diff}`] || { w: 0, l: 0, d: 0 };
export const getAllStats = () => stats();
export function bumpStat(gameId, diff, key) {
  if (!safeId(gameId) || !safeId(diff) || !['w', 'l', 'd'].includes(key)) return false;
  const all = stats();
  const k = `${gameId}:${diff}`;
  all[k] = { ...getStats(gameId, diff), [key]: getStats(gameId, diff)[key] + 1 };
  return writeJSON('arcade:stats', all);
}

// ---- Favourites ----
export const getFavs = () => { const f = readJSON('arcade:favs', []); return Array.isArray(f) ? f : []; };
export function toggleFav(id) {
  const f = getFavs();
  const next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
  return { favs: next, saved: writeJSON('arcade:favs', next) };
}

// ---- Recently played (arcade-specific list, plus the global recent list) ----
export const getPlayed = () => { const p = readJSON('arcade:played', []); return Array.isArray(p) ? p : []; };
export function markPlayed(game) {
  const next = [game.id, ...getPlayed().filter((x) => x !== game.id)].slice(0, 8);
  writeJSON('arcade:played', next);
  trackRecent({ id: `game:${game.id}`, title: game.title, zone: 'Arcade', path: `/arcade/${game.id}`, kind: 'game' });
}

// ---- Per-game difficulty ----
export const getDifficulty = (gameId, fallback) => readJSON(`arcade:diff:${gameId}`, fallback);
export const setDifficulty = (gameId, d) => writeJSON(`arcade:diff:${gameId}`, d);
