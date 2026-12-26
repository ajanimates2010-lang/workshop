// Tiny Web Audio sound effects. No audio files; the context is created on first use (after a user gesture).
import { loadPrefs, savePrefs } from '../storage/prefs.js';

let ctx = null;
let muted = !!loadPrefs().muted;

const SOUNDS = {
  click: [[520, 0.05, 'square']],
  move: [[300, 0.03, 'square']],
  eat: [[660, 0.06, 'square'], [880, 0.08, 'square']],
  hit: [[200, 0.06, 'sawtooth']],
  flag: [[440, 0.05, 'triangle']],
  win: [[523, 0.1, 'triangle'], [659, 0.1, 'triangle'], [784, 0.2, 'triangle']],
  lose: [[330, 0.15, 'sawtooth'], [220, 0.25, 'sawtooth']],
};

export const isMuted = () => muted;
export function setMuted(v) { muted = !!v; savePrefs({ muted }); }

export function play(name) {
  if (muted) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = ctx || new AC();
    if (ctx.state === 'suspended') ctx.resume();
    let t = ctx.currentTime;
    for (const [freq, dur, type] of SOUNDS[name] || []) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t); o.stop(t + dur);
      t += dur * 0.9;
    }
  } catch { /* audio is optional */ }
}
