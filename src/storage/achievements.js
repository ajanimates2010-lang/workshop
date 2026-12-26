// Achievements are unlocked only by real actions in this app. Stored locally; nothing is sent anywhere.
import { readJSON, writeJSON } from './safeStorage.js';

export const ACHIEVEMENTS = [
  { id: 'first-quiz', title: 'First Quiz Completed', description: 'Finish any quiz in Learn.', icon: 'GraduationCap' },
  { id: 'first-game-played', title: 'First Game Played', description: 'Start an arcade game, or play a game from the gallery or your own project.', icon: 'Gamepad2' },
  { id: 'first-game-created', title: 'First Game Created', description: 'Make a change to a Studio project so that it is saved.', icon: 'Hammer' },
  { id: 'first-game-shared', title: 'First Game Shared', description: 'Export a game ZIP or a project file. (The app cannot see whether you actually send it to anyone.)', icon: 'Download' },
  { id: 'first-remix', title: 'First Remix Created', description: 'Remix a gallery example or one of your own games.', icon: 'Copy' },
];
export const getAchievement = (id) => ACHIEVEMENTS.find((a) => a.id === id) || null;
export const EVENT = 'workshop:achievement';

export function getUnlocked() {
  const raw = readJSON('achievements', {});
  const out = {};
  if (raw && typeof raw === 'object') for (const a of ACHIEVEMENTS) if (Number.isFinite(raw[a.id])) out[a.id] = raw[a.id];
  return out;
}

// Idempotent. Returns { known, newly, saved }. Dispatches a window event so the toast can announce a new unlock.
export function award(id) {
  const a = getAchievement(id);
  if (!a) return { known: false, newly: false, saved: false };
  const have = getUnlocked();
  if (have[id]) return { known: true, newly: false, saved: true };
  have[id] = Date.now();
  const saved = writeJSON('achievements', have);
  try { if (typeof window !== 'undefined' && window.dispatchEvent) window.dispatchEvent(new CustomEvent(EVENT, { detail: { id, title: a.title, saved } })); } catch { /* ignore */ }
  return { known: true, newly: true, saved };
}
export const resetAchievements = () => writeJSON('achievements', {});
