// Self-contained Web Audio synthesis for game templates (no audio files). Created lazily after a user gesture.
const SOUNDS = {
  jump: [[380, 0.09, 'sq', 620]],
  coin: [[880, 0.05, 'sq'], [1320, 0.09, 'sq']],
  key: [[660, 0.06, 'sq'], [990, 0.06, 'sq'], [1320, 0.1, 'sq']],
  door: [[220, 0.08, 'sq'], [330, 0.08, 'sq'], [440, 0.12, 'sq']],
  stomp: [[300, 0.07, 'sq', 120]],
  hit: [[180, 0.18, 'saw', 70]],
  shoot: [[740, 0.05, 'sq', 420]],
  boom: [[160, 0.12, 'saw', 50]],
  power: [[523, 0.07, 'sq'], [784, 0.07, 'sq'], [1047, 0.1, 'sq']],
  push: [[140, 0.05, 'sq']],
  step: [[260, 0.02, 'sq']],
  win: [[523, 0.1, 'sq'], [659, 0.1, 'sq'], [784, 0.1, 'sq'], [1047, 0.25, 'sq']],
  lose: [[330, 0.16, 'saw'], [247, 0.16, 'saw'], [165, 0.3, 'saw']],
  start: [[440, 0.07, 'sq'], [660, 0.1, 'sq']],
};

export function createSfx({ enabled = true, style = 'retro' } = {}) {
  let ctx = null;
  let on = enabled;
  const play = (name) => {
    if (!on) return;
    try {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return;
      ctx = ctx || new AC();
      if (ctx.state === 'suspended') ctx.resume();
      let t = ctx.currentTime;
      for (const [f, d, kind, to] of SOUNDS[name] || []) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = style === 'soft' ? (kind === 'saw' ? 'triangle' : 'sine') : (kind === 'saw' ? 'sawtooth' : 'square');
        o.frequency.setValueAtTime(f, t);
        if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
        const vol = style === 'soft' ? 0.1 : 0.045;
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g).connect(ctx.destination);
        o.start(t); o.stop(t + d + 0.02);
        t += d * 0.9;
      }
    } catch { /* sound is optional */ }
  };
  return { play, setEnabled: (v) => { on = !!v; }, destroy: () => { try { ctx && ctx.close(); } catch { /* ignore */ } ctx = null; } };
}
