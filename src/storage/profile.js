// Local creator profile. Stored only in this browser (LocalStorage). There are no accounts and nothing is shared.
import { readJSON, writeJSON } from './safeStorage.js';

const KEY = 'profile';
export const cleanName = (n) => (typeof n === 'string' ? n.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) : '');
export function getProfile() {
  const p = readJSON(KEY, {});
  return { name: cleanName(p && p.name), createdAt: Number.isFinite(p && p.createdAt) ? p.createdAt : null };
}
export function saveProfile({ name }) {
  const prev = getProfile();
  const next = { name: cleanName(name), createdAt: prev.createdAt || Date.now() };
  return { profile: next, saved: writeJSON(KEY, next) };
}
export const clearProfile = () => writeJSON(KEY, {});
