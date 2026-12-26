import { useCallback, useEffect, useRef, useState } from 'react';
import { W, H, createBreakout, step, launch, movePaddleTo } from '../logic/breakout.js';
import { useKeys, useKeyUp, useRaf, useAutoPause, useCanvasColors } from '../hooks.js';
import { getBest, submitScore } from '../../storage/arcade.js';
import { play } from '../../services/sfx.js';
import { Hud, Overlay, useOnce, canvasSetup } from './parts.jsx';

export default function Breakout({ game, difficulty, paused, setPaused, onPlay, onRestart }) {
  const canvas = useRef(null);
  const st = useRef(null);
  if (!st.current) st.current = createBreakout(difficulty);
  const held = useRef({ left: false, right: false });
  const colors = useCanvasColors();
  const noteStart = useOnce(onPlay);
  const [view, setView] = useState({ score: 0, lives: 3, status: 'ready' });
  const [best, setBest] = useState(() => getBest(game.id, difficulty));
  const [newBest, setNewBest] = useState(false);
  const running = !paused && (view.status === 'ready' || view.status === 'playing');

  const draw = useCallback(() => {
    const c = canvas.current;
    if (!c || !colors.bg) return;
    const ctx = canvasSetup(c, W, H);
    const s = st.current;
    ctx.fillStyle = colors.bg; ctx.fillRect(0, 0, W, H);
    const rowColors = [colors.bored, colors.brand, colors.productive, colors.developers, colors.muted, colors.border];
    s.bricks.forEach((b) => { if (!b.alive) return; ctx.fillStyle = rowColors[b.row % rowColors.length]; ctx.fillRect(b.x, b.y, b.w, b.h); });
    ctx.fillStyle = colors.text; ctx.fillRect(s.paddle.x, s.paddle.y, s.paddle.w, s.paddle.h);
    ctx.fillStyle = colors.brand; ctx.beginPath(); ctx.arc(s.ball.x, s.ball.y, s.ball.r, 0, Math.PI * 2); ctx.fill();
  }, [colors]);
  useEffect(draw, [draw, paused, view]);

  const launchBall = useCallback(() => {
    const s = st.current;
    if (paused || s.status !== 'ready') return;
    launch(s); noteStart(); play('click');
    setView((v) => ({ ...v, status: s.status }));
  }, [paused]); // eslint-disable-line react-hooks/exhaustive-deps

  useKeys((e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); held.current.left = true; }
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); held.current.right = true; }
    else if (e.key === ' ') { e.preventDefault(); launchBall(); }
    else if (e.key === 'p' || e.key === 'P') { if (view.status === 'playing') setPaused((p) => !p); }
  });
  useKeyUp((e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') held.current.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') held.current.right = false;
  });
  useAutoPause(() => { if (st.current.status === 'playing') setPaused(true); });

  const pointerMove = (e) => {
    const r = canvas.current.getBoundingClientRect();
    movePaddleTo(st.current, ((e.clientX - r.left) / r.width) * W);
    if (paused) return;
    draw();
  };

  useRaf((dt) => {
    const s = st.current;
    const dir = (held.current.right ? 1 : 0) - (held.current.left ? 1 : 0);
    const ev = step(s, dt, { dir });
    if (ev.includes('brick')) play('hit'); else if (ev.includes('paddle') || ev.includes('wall')) play('move');
    if (ev.some((x) => x === 'life' || x === 'win' || x === 'lose' || x === 'brick')) setView({ score: s.score, lives: s.lives, status: s.status });
    draw();
  }, running);

  useEffect(() => {
    if (view.status !== 'over' && view.status !== 'won') return;
    play(view.status === 'won' ? 'win' : 'lose');
    const r = submitScore(game.id, difficulty, view.score, 'high');
    setBest(r.best); setNewBest(r.isNew && view.score > 0);
  }, [view.status]); // eslint-disable-line react-hooks/exhaustive-deps
  const latest = useRef(view); latest.current = view;
  useEffect(() => () => { const v = latest.current; if ((v.status === 'playing' || v.status === 'ready') && v.score > 0) submitScore(game.id, difficulty, v.score, 'high'); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const over = view.status === 'over' || view.status === 'won';
  return (
    <div className="game-body">
      <Hud items={[{ label: 'Score', value: view.score }, { label: 'Lives', value: view.lives }, { label: 'Best', value: best ?? '—' }]} />
      <div className="board-wrap" style={{ maxWidth: W }}>
        <canvas
          ref={canvas} className="game-canvas" style={{ aspectRatio: `${W} / ${H}`, touchAction: 'none' }}
          role="img" aria-label={`Breakout. Score ${view.score}, ${view.lives} lives.`}
          onPointerMove={pointerMove} onPointerDown={(e) => { pointerMove(e); launchBall(); }}
        />
        {view.status === 'ready' && !paused && <Overlay passive title={view.lives === 3 && view.score === 0 ? 'Ready?' : 'Ball lost'}>Press Space or tap to launch. Move with ← → or drag.</Overlay>}
        {paused && !over && <Overlay title="Paused" actions={<button className="btn" onClick={() => setPaused(false)}>Resume</button>} />}
        {over && (
          <Overlay title={view.status === 'won' ? 'You cleared every brick!' : 'Game over'} actions={<button className="btn" onClick={onRestart}>Play again</button>}>
            {`Score ${view.score}.`}{newBest ? ' New best!' : ''}
          </Overlay>
        )}
      </div>
    </div>
  );
}
