// Built-in example games, authored by this project. They are ordinary configs, so they play, edit and export like any project.
import { createDefaultConfig, sanitizeConfig } from '../engine/config.js';
import { setPath } from '../engine/util.js';

const LIC = { id: 'cc0-1.0', holder: 'The Workshop', year: 2026 };
function ex(id, title, template, description, patch, tags = []) {
  const cfg = createDefaultConfig(template);
  cfg.title = title; cfg.description = description;
  for (const [p, v] of Object.entries(patch)) setPath(cfg, p, v);
  const r = sanitizeConfig(cfg);
  return { id, title, template, description, author: 'The Workshop', license: LIC, tags, config: r.config };
}

export const EXAMPLES = [
  ex('meadow-run', 'Meadow Run', 'platformer', 'A gentle first level: five lives, slow enemies and a high jump.', { 'gameplay.lives': 5, 'gameplay.jumpHeight': 4, 'gameplay.enemySpeed': 40 }, ['easy', 'beginner']),
  ex('cliff-climber', 'Cliff Climber', 'platformer', 'Harder cliffs with a double jump. Collect every coin to open the flag.', { 'gameplay.level': 'cliffs', 'gameplay.doubleJump': true, 'gameplay.requireAllCoins': true, 'appearance.background.type': 'stars', 'appearance.background.color1': '#1e1b4b', 'appearance.background.color2': '#e0e7ff', 'appearance.colors.solid': '#7c3aed' }, ['hard', 'night']),
  ex('neon-dash', 'Neon Dash', 'runner', 'Fast, dense and dark. Survive 300 metres.', { 'gameplay.startSpeed': 280, 'gameplay.maxSpeed': 460, 'gameplay.density': 4, 'gameplay.goalDistance': 300, 'appearance.background.type': 'grid', 'appearance.background.color1': '#0f172a', 'appearance.background.color2': '#22d3ee', 'appearance.colors.solid': '#164e63', 'appearance.colors.danger': '#f472b6', 'appearance.character.shape': 'triangle' }, ['hard', 'neon']),
  ex('sunset-sprint', 'Sunset Sprint', 'runner', 'A relaxed 150 metre run with five lives.', { 'gameplay.lives': 5, 'gameplay.goalDistance': 150, 'gameplay.startSpeed': 200, 'gameplay.maxSpeed': 320, 'appearance.character.shape': 'round' }, ['easy']),
  ex('dungeon-keys', 'Dungeon Keys', 'topdown', 'Three keys, one door, and guards that chase you.', { 'gameplay.enemyBehavior': 'chase', 'gameplay.enemyCount': 3, 'gameplay.enemySpeed': 55, 'appearance.character.shape': 'ghost', 'appearance.character.color': '#a78bfa' }, ['adventure']),
  ex('maze-42', 'Maze 42', 'topdown', 'A generated maze with a three-minute timer.', { 'gameplay.map': 'maze', 'gameplay.mazeSeed': 42, 'gameplay.enemyCount': 3, 'gameplay.timeLimit': 180, 'appearance.colors.solid': '#3f6212', 'appearance.background.color1': '#14532d' }, ['maze', 'timed']),
  ex('asteroid-belt', 'Asteroid Belt', 'shooter', 'Clear 40 enemies before they clear you.', { 'gameplay.enemiesToWin': 40, 'gameplay.spawnRate': 1.6, 'appearance.character.shape': 'triangle', 'appearance.character.color': '#38bdf8' }, ['space']),
  ex('rapid-fire', 'Rapid Fire', 'shooter', 'Auto-fire, two lives and a crowd of enemies.', { 'gameplay.autoFire': true, 'gameplay.fireRate': 8, 'gameplay.lives': 2, 'gameplay.spawnRate': 2.2, 'gameplay.enemiesToWin': 50 }, ['space', 'hard']),
  ex('crate-warehouse', 'Crate Warehouse', 'puzzle', 'All five crate-pushing levels.', {}, ['puzzle']),
  ex('quick-crates', 'Quick Crates', 'puzzle', 'Three levels, each with a 60-move limit.', { 'gameplay.levels': 3, 'gameplay.moveLimit': 60 }, ['puzzle', 'timed']),
];
export const getExample = (id) => EXAMPLES.find((e) => e.id === id) || null;
