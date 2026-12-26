// LocalStorage wrapper that never throws (private mode, quota, corrupt JSON).
const PREFIX = 'workshop:';

export function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    const value = JSON.parse(raw);
    if (fallback !== null && (value === null || typeof value !== typeof fallback ||
        (typeof fallback === 'object' && Array.isArray(value) !== Array.isArray(fallback)))) return fallback;
    return value;
  } catch {
    return fallback;
  }
}

/** Returns true only if the write actually succeeded. */
export function writeJSON(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
