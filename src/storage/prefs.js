import { readJSON, writeJSON } from './safeStorage.js';

const DEFAULTS = {
  theme: null,
  accent: '#22d3ee',
  density: 'comfortable',
  font: 'system',
  background: 'grid',
  backgroundStart: '#0b1020',
  backgroundEnd: '#152238',
  onboardingDismissed: false,
};

export const loadPrefs = () => ({ ...DEFAULTS, ...readJSON('prefs', {}) });

export function savePrefs(patch) {
  const next = { ...loadPrefs(), ...patch };
  return { ok: writeJSON('prefs', next), prefs: next };
}
