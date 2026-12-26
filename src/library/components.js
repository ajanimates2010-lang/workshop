// Component library: ready-made, validated bundles of settings that can be applied to a project in one click.
// A component is { id, name, category, templates: 'all' | [templateIds], description, patch: { 'config.path': value } }.
import { sanitizeConfig } from '../engine/config.js';
import { setPath, clone } from '../engine/util.js';

const ch = (id, name, shape, color, eyes, description) => ({ id: `char-${id}`, name, category: 'Characters', templates: 'all', description, patch: { 'appearance.character.shape': shape, 'appearance.character.color': color, 'appearance.character.eyes': eyes } });
const bg = (id, name, type, c1, c2, description) => ({ id: `bg-${id}`, name, category: 'Backgrounds', templates: 'all', description, patch: { 'appearance.background.type': type, 'appearance.background.color1': c1, 'appearance.background.color2': c2 } });
const theme = (id, name, p, description) => ({ id: `theme-${id}`, name, category: 'Colour themes', templates: 'all', description, patch: { 'appearance.colors.solid': p[0], 'appearance.colors.accent': p[1], 'appearance.colors.danger': p[2] } });
const snd = (id, name, patch, description) => ({ id: `sound-${id}`, name, category: 'Sound', templates: 'all', description, patch });
const diff = (tpl, id, name, patch, description) => ({ id: `diff-${tpl}-${id}`, name, category: 'Difficulty', templates: [tpl], description, patch });

export const COMPONENTS = [
  ch('classic', 'Classic square', 'square', '#f5a524', true, 'Orange square with eyes.'),
  ch('friendly', 'Friendly blob', 'round', '#38bdf8', true, 'Round and blue.'),
  ch('sharp', 'Sharp triangle', 'triangle', '#4ade80', false, 'Green triangle, no eyes.'),
  ch('ghost', 'Little ghost', 'ghost', '#a78bfa', true, 'Purple ghost.'),
  ch('robot', 'Robot', 'square', '#94a3b8', false, 'Grey square, no eyes.'),
  bg('sunny', 'Sunny sky', 'gradient', '#7dd3fc', '#e0f2fe', 'Light blue gradient.'),
  bg('night', 'Night stars', 'stars', '#0b1020', '#e2e8f0', 'Dark sky with stars.'),
  bg('blueprint', 'Blueprint grid', 'grid', '#1e3a8a', '#93c5fd', 'Blue grid.'),
  bg('dusk', 'Dusk', 'gradient', '#312e81', '#f472b6', 'Purple to pink gradient.'),
  bg('plain', 'Plain dark', 'solid', '#111827', '#111827', 'A single dark colour.'),
  theme('forest', 'Forest', ['#65a30d', '#facc15', '#b91c1c'], 'Greens with golden pickups.'),
  theme('ocean', 'Ocean', ['#0e7490', '#fde047', '#e11d48'], 'Teal ground, yellow pickups.'),
  theme('candy', 'Candy', ['#ec4899', '#fef08a', '#7c3aed'], 'Pink and purple.'),
  theme('mono', 'High contrast', ['#e5e7eb', '#ffffff', '#ef4444'], 'Light ground, white pickups, red hazards.'),
  snd('retro', 'Retro beeps', { 'sound.enabled': true, 'sound.style': 'retro' }, 'Square-wave effects.'),
  snd('soft', 'Soft tones', { 'sound.enabled': true, 'sound.style': 'soft' }, 'Gentle sine tones.'),
  snd('off', 'Silent', { 'sound.enabled': false }, 'No sound effects.'),
  diff('platformer', 'easy', 'Platformer: easy', { 'gameplay.lives': 6, 'gameplay.jumpHeight': 4.5, 'gameplay.enemySpeed': 30, 'gameplay.doubleJump': true, 'gameplay.requireAllCoins': false }, 'Six lives, high jump, double jump.'),
  diff('platformer', 'hard', 'Platformer: hard', { 'gameplay.lives': 2, 'gameplay.jumpHeight': 2.8, 'gameplay.enemySpeed': 90, 'gameplay.doubleJump': false, 'gameplay.requireAllCoins': true }, 'Two lives, low jump, fast enemies, all coins needed.'),
  diff('runner', 'easy', 'Runner: easy', { 'gameplay.lives': 5, 'gameplay.startSpeed': 200, 'gameplay.maxSpeed': 300, 'gameplay.density': 2 }, 'Slow and sparse.'),
  diff('runner', 'hard', 'Runner: hard', { 'gameplay.lives': 2, 'gameplay.startSpeed': 320, 'gameplay.maxSpeed': 520, 'gameplay.acceleration': 20, 'gameplay.density': 5 }, 'Fast and dense.'),
  diff('topdown', 'easy', 'Top-down: easy', { 'gameplay.health': 8, 'gameplay.enemyCount': 2, 'gameplay.enemySpeed': 40, 'gameplay.keysNeeded': 1, 'gameplay.timeLimit': 0 }, 'More health, fewer guards, one key.'),
  diff('topdown', 'hard', 'Top-down: hard', { 'gameplay.health': 3, 'gameplay.enemyCount': 6, 'gameplay.enemyBehavior': 'chase', 'gameplay.enemySpeed': 90, 'gameplay.keysNeeded': 3, 'gameplay.timeLimit': 150 }, 'Six chasing guards and a timer.'),
  diff('shooter', 'easy', 'Shooter: easy', { 'gameplay.lives': 6, 'gameplay.enemySpeed': 60, 'gameplay.spawnRate': 0.8, 'gameplay.autoFire': true, 'gameplay.enemiesToWin': 15 }, 'Few, slow enemies and auto-fire.'),
  diff('shooter', 'hard', 'Shooter: hard', { 'gameplay.lives': 2, 'gameplay.enemySpeed': 150, 'gameplay.spawnRate': 2.5, 'gameplay.enemiesToWin': 60, 'gameplay.powerUps': false }, 'Fast crowds, no power-ups.'),
  diff('puzzle', 'easy', 'Puzzle: easy', { 'gameplay.levels': 3, 'gameplay.moveLimit': 0, 'gameplay.undo': true }, 'First three levels, unlimited moves.'),
  diff('puzzle', 'hard', 'Puzzle: hard', { 'gameplay.levels': 5, 'gameplay.moveLimit': 70, 'gameplay.undo': false }, 'All levels, 70-move limit, no undo.'),
];
export const CATEGORIES = ['Characters', 'Backgrounds', 'Colour themes', 'Difficulty', 'Sound'];
export const forTemplate = (templateId) => COMPONENTS.filter((c) => c.templates === 'all' || c.templates.includes(templateId));

// Returns a new config with the component applied (re-validated), or null if it does not fit the template.
export function applyComponent(config, component) {
  if (component.templates !== 'all' && !component.templates.includes(config.template)) return null;
  const next = clone(config);
  for (const [p, v] of Object.entries(component.patch)) setPath(next, p, v);
  const r = sanitizeConfig(next);
  return r.ok ? r.config : null;
}
