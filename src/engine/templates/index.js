import platformer from './platformer.js';
import runner from './runner.js';
import topdown from './topdown.js';
import shooter from './shooter.js';
import puzzle from './puzzle.js';

export const TEMPLATE_LIST = [platformer, runner, topdown, shooter, puzzle];
export const TEMPLATES = Object.fromEntries(TEMPLATE_LIST.map((t) => [t.id, t]));
