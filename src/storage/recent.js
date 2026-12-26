import { readJSON, writeJSON } from './safeStorage.js';

const KEY = 'recent';
const MAX = 8;

/** Items: { id, title, zone, path, kind } — only real user actions should call this. */
export const getRecent = () => {
  const list = readJSON(KEY, []);
  return Array.isArray(list) ? list.filter((item) => item && typeof item.id === 'string' &&
    typeof item.title === 'string' && typeof item.zone === 'string' &&
    typeof item.path === 'string' && /^\/(?!\/)/.test(item.path)).slice(0, MAX) : [];
};

export function trackRecent(item) {
  const next = [item, ...getRecent().filter((r) => r.id !== item.id)].slice(0, MAX);
  return writeJSON(KEY, next);
}
