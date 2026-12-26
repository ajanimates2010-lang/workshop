import { useCallback, useEffect, useRef, useState } from 'react';
import { createSnake, step, turn } from '../logic/snake.js';
import { useKeys, keyToDir, useSwipe, useRaf, useAutoPause, useCanvasColors } from '../hooks.js';
import { getBest, submitScore } from '../../storage/arcade.js';
import { play } from '../../services/sfx.js';
import { Hud, Overlay, DPad, useOnce, canvasSetup } from './parts.jsx';

const N = 20, CELL = 20, SIZE = N * CELL;
const STEP_MS = { easy: 140, medium: 100, hard: 70 };

export default function SnakeGame({ game, difficulty, paused, setPaused, onPlay, onRestart }) {
  const ms = STEP_MS[difficulty] || 100;
  const canvas = useRef(null), area = useRef(null);
  const st = useRef(null);
  if (!st.current) st.current = createSnake({ w: N, h: N });
  const acc = useRef(0);
  const colors = useCanvasColors();
  const noteStart = useOnce(onPlay);
  const [started, setStarted] = useState(false);
  const [view, setView] = useState({ score: 0, status: 'playing' });
  const [best, setBest] = useState(() => getBest(game.id, difficulty));
  const [newBest, setNewBest] = useState(false);
  const running = started && !paused && view.status === 'playing';

  const draw = useCallback(() => {
    const c = canvas.current;
    if (!c || !colors.bg) return;
    const ctx = canvasSetup(c, SIZE, SIZE);
    const s = st.current;
    ctx.fillStyle = colors.bg; ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.strokeStyle = colors.border; ctx.globalAlpha = 0.35; ctx.lineWidth = 1;
    for (let i = 1; i < N; i++) { ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, SIZE); ctx.moveTo(0, i * CELL); ctx.lineTo(SIZE, i * CELL); ctx.stroke(); }
    ctx.globalAlpha = 1;
    if (s.food) { ctx.fillStyle = colors.bored; ctx.beginPath(); ctx.arc(s.food.x * CELL + CELL / 2, s.food.y * CELL + CELL / 2, CELL * 0.38, 0, Math.PI * 2); ctx.fill(); }
    s.snake.forEach((p, i) => {
      ctx.fillStyle = i === 0 ? colors.brand : colors.productive;
      ctx.fillRect(p.x * CELL + 1, p.y * CELL + 1, CELL - 2, CELL - 2);
    });
  }, [colors]);

  useEffect(draw, [draw, paused, view]);

  const steer = useCallback((dir) => {
    if (view.status !== 'playing' || paused) return;
    turn(st.current, dir);
    if (!started) { setStarted(true); noteStart(); }
  }, [view.status, paused, started]); // eslint-disable-line react-hooks/exhaustive-deps

  useKeys((e) => {
    const d = keyToDir(e);
    if (d) { e.preventDefault(); steer(d); return; }
    if (e.key === ' ' || e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      if (started && view.status === 'playing') setPaused((p) => !p);
    }
  });
  useSwipe(area, steer);
  useAutoPause(() => { if (started) setPaused(true); });

  useRaf((dt) => {
    const s = st.current;
    acc.current += dt * 1000;
    let changed = false;
    while (acc.current >= ms) {
      acc.current -= ms;
      step(s);
      if (s.ate) { play('eat'); changed = true; }
      if (s.status !== 'playing') { changed = true; break; }
    }
    if (changed) setView({ score: s.score, status: s.status });
    draw();
  }, running);

  // Record the score when the round ends, and when leaving mid-round.
  useEffect(() => {
    if (view.status === 'playing') return;
    play(view.status === 'won' ? 'win' : 'lose');
    const r = submitScore(game.id, difficulty, view.score, 'high');
    setBest(r.best); setNewBest(r.isNew && view.score > 0);
  }, [view.status]); // eslint-disable-line react-hooks/exhaustive-deps
  const latest = useRef(view); latest.current = view;
  useEffect(() => () => { if (latest.current.status === 'playing' && latest.current.score > 0) submitScore(game.id, difficulty, latest.current.score, 'high'); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const over = view.status !== 'playing';
  return (
    <div className="game-body">
      <Hud items={[{ label: 'Score', value: view.score }, { label: 'Best', value: best ?? '—' }, { label: 'Length', value: st.current.snake.length }]} />
      <div className="board-wrap" ref={area} style={{ maxWidth: SIZE }}>
        <canvas ref={canvas} className="game-canvas" style={{ aspectRatio: '1 / 1' }} role="img" aria-label={`Snake board. Score ${view.score}.`} />
        {!started && !over && <Overlay passive title="Ready?">Press an arrow key or swipe to start.</Overlay>}
        {paused && !over && <Overlay title="Paused" actions={<button className="btn" onClick={() => setPaused(false)}>Resume</button>} />}
        {over && (
          <Overlay title={view.status === 'won' ? 'You filled the board!' : 'Game over'} actions={<button className="btn" onClick={onRestart}>Play again</button>}>
            {`Score ${view.score}.`}{newBest ? ' New best!' : ''}
          </Overlay>
        )}
      </div>
      <DPad onDir={steer} />
    </div>
  );
}
