import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { loadPrefs, savePrefs } from '../storage/prefs.js';
import blueprintBackground from '../assets/workshop-blueprint.svg';
import auroraBackground from '../assets/workshop-aurora.svg';
import circuitBackground from '../assets/workshop-circuit.svg';

const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

const HEX = /^#[0-9a-f]{6}$/i;
const VALID = {
  theme: (v) => v === null || v === 'light' || v === 'dark',
  accent: (v) => typeof v === 'string' && HEX.test(v),
  density: (v) => v === 'comfortable' || v === 'compact',
  font: (v) => v === 'system' || v === 'mono',
  background: (v) => ['grid', 'gradient', 'plain', 'blueprint', 'aurora', 'circuit'].includes(v),
  backgroundStart: (v) => typeof v === 'string' && HEX.test(v),
  backgroundEnd: (v) => typeof v === 'string' && HEX.test(v),
};

function accentForeground(hex) {
  const channels = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((value) => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  const luminance = .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2];
  return luminance > .42 ? '#081116' : '#f8fafc';
}

function initialPreferences() {
  const stored = loadPrefs();
  const fallback = {
    theme: null, accent: '#22d3ee', density: 'comfortable', font: 'system', background: 'grid',
    backgroundStart: '#0b1020', backgroundEnd: '#152238',
  };
  return Object.fromEntries(Object.entries(VALID).map(([key, valid]) => [key, valid(stored[key]) ? stored[key] : fallback[key]]));
}

function systemTheme() {
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function ThemeProvider({ children }) {
  const [preferences, setPreferences] = useState(initialPreferences);
  const theme = preferences.theme || systemTheme();

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.density = preferences.density;
    root.dataset.font = preferences.font;
    root.dataset.background = preferences.background;
    root.style.setProperty('--user-accent', preferences.accent);
    root.style.setProperty('--brand-ink', accentForeground(preferences.accent));
    root.style.setProperty('--background-start', preferences.backgroundStart);
    root.style.setProperty('--background-end', preferences.backgroundEnd);
    const wallpaper = { blueprint: blueprintBackground, aurora: auroraBackground, circuit: circuitBackground }[preferences.background];
    if (wallpaper) root.style.setProperty('--background-image', `url("${wallpaper}")`);
    else root.style.removeProperty('--background-image');
  }, [theme, preferences]);

  const updatePreference = useCallback((key, value) => {
    const valid = VALID[key];
    if (!valid || !valid(value)) return false;
    const result = savePrefs({ [key]: value });
    setPreferences((current) => ({ ...current, [key]: value }));
    return result.ok;
  }, []);

  const toggle = useCallback(() => {
    updatePreference('theme', theme === 'dark' ? 'light' : 'dark');
  }, [theme, updatePreference]);

  const value = useMemo(() => ({
    theme,
    themePreference: preferences.theme || 'system',
    accent: preferences.accent,
    density: preferences.density,
    font: preferences.font,
    background: preferences.background,
    backgroundStart: preferences.backgroundStart,
    backgroundEnd: preferences.backgroundEnd,
    toggle,
    updatePreference,
  }), [theme, preferences, toggle, updatePreference]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
