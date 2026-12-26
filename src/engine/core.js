// Headless simulation core: the runtime and the tests drive the very same update function.
import { TEMPLATES } from './templates/index.js';
import { createInputState } from './input.js';

export const STEP = 1 / 120;

export function createSim(cfg, seed = 1, input = createInputState()) {
  const tpl = TEMPLATES[cfg.template];
  return { tpl, cfg, s: tpl.init(cfg, { seed }), input, time: 0, events: [] };
}

export function stepSim(sim, dt = STEP) {
  sim.tpl.update(sim.s, sim.input, dt);
  sim.input.pressed.clear();
  sim.time += dt;
  if (sim.s.sfx.length) { sim.events.push(...sim.s.sfx); sim.s.sfx.length = 0; }
}
