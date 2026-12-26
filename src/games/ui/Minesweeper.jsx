import { useEffect, useRef, useState } from 'react';
import { LEVELS, createBoard, reveal, toggleFlag, chord } from '../logic/minesweeper.js';
import { getBest, submitScore } from '../../storage/arcade.js';
import { play } from '../../services/sfx.js';
import { fmtTime } from '../hooks.js';
import { Hud, Overlay, useOnce } from './parts.jsx';
import Icon from '../../components/Icon.jsx';

export default function Minesweeper({ game, difficulty, onPlay, onRestart }) {
  const level = LEVELS[difficulty] || LEVELS.easy;
  const [b, setB] = useState(() => createBoard(level));
  const [cursor, setCursor] = useState(0);
  const [flagMode, setFlagMode] = useState(false);
  const [now, setNow] = useState(0);
  const startedAt = useRef(null);
  const [finalTime, setFinalTime] = useState(null);
  const [best, setBest] = useState(() => getBest(game.id, difficulty));
  const [newBest, setNewBest] = useState(false);
  const refs = useRef([]);
  const press = useRef({ timer: null, long: false });
  const noteStart = useOnce(onPlay);

  const elapsed = finalTime ?? (startedAt.current ? Math.max(0, Math.floor((now - startedAt.current) / 1000)) : 0);

  useEffect(() => {
    if (b.status !== 'playing') return undefined;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [b.status]);

  const apply = (next) => {
    if (next === b) return;
    if (b.status === 'ready' && next.status !== 'ready') { startedAt.current = Date.now(); setNow(Date.now()); noteStart(); }
    setB(next);
    if (next.status === 'won' || next.status === 'lost') {
      const secs = Math.max(1, Math.floor((Date.now() - startedAt.current) / 1000));
      setFinalTime(secs);
      if (next.status === 'won') {
        play('win');
        const r = submitScore(game.id, difficulty, secs, 'low');
        setBest(r.best); setNewBest(r.isNew);
      } else play('lose');
    } else if (next.revealedCount > b.revealedCount) play('click');
  };

  const doReveal = (i) => {
    const c = b.cells[i];
    if (c.revealed) return apply(chord(b, i));
    apply(reveal(b, i));
  };
  const doFlag = (i) => { const n = toggleFlag(b, i); if (n !== b) play('flag'); apply(n); };

  const onCellClick = (i) => {
    if (press.current.long) { press.current.long = false; return; }
    setCursor(i);
    if (flagMode) doFlag(i); else doReveal(i);
  };
  const onPointerDown = (i, e) => {
    if (e.pointerType === 'mouse') return;
    press.current.long = false;
    clearTimeout(press.current.timer);
    press.current.timer = setTimeout(() => { press.current.long = true; doFlag(i); }, 450);
  };
  const cancelPress = () => clearTimeout(press.current.timer);

  const onKeyDown = (e) => {
    const { cols, rows } = b;
    let c = cursor;
    if (e.key === 'ArrowRight') c = (cursor % cols) < cols - 1 ? cursor + 1 : cursor;
    else if (e.key === 'ArrowLeft') c = (cursor % cols) > 0 ? cursor - 1 : cursor;
    else if (e.key === 'ArrowUp') c = cursor - cols >= 0 ? cursor - cols : cursor;
    else if (e.key === 'ArrowDown') c = cursor + cols < cols * rows ? cursor + cols : cursor;
    else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); doFlag(cursor); return; }
    else return;
    e.preventDefault(); setCursor(c); refs.current[c]?.focus();
  };

  const label = (c, i) => {
    const pos = `Row ${Math.floor(i / b.cols) + 1}, column ${(i % b.cols) + 1}`;
    if (c.flagged) return `${pos}, flagged`;
    if (!c.revealed) return `${pos}, hidden`;
    if (c.mine) return `${pos}, mine`;
    return `${pos}, ${c.adj || 'no'} adjacent mines`;
  };

  const over = b.status === 'won' || b.status === 'lost';
  return (
    <div className="game-body">
      <Hud items={[{ label: 'Mines left', value: b.mines - b.flags }, { label: 'Time', value: fmtTime(elapsed) }, { label: 'Best', value: best == null ? '—' : fmtTime(best) }]} />
      <div className="ms-tools">
        <button type="button" className="btn ghost" aria-pressed={flagMode} onClick={() => setFlagMode((f) => !f)}>
          <Icon name="Flag" size={18} /> Flag mode: {flagMode ? 'on' : 'off'}
        </button>
      </div>
      <div className="board-wrap ms-scroll">
        <div
          className="ms-grid" role="grid" aria-label="Minesweeper board" onKeyDown={onKeyDown}
          style={{ gridTemplateColumns: `repeat(${b.cols}, minmax(28px, 1fr))`, minWidth: b.cols * 28, maxWidth: b.cols * 44 }}
        >
          {b.cells.map((c, i) => (
            <button
              key={i} ref={(el) => { refs.current[i] = el; }} type="button" role="gridcell"
              tabIndex={i === cursor ? 0 : -1}
              className={`ms-cell ${c.revealed ? 'open' : ''} ${c.flagged ? 'flag' : ''} ${c.revealed && c.mine ? 'mine' : ''} ${b.exploded === i ? 'boom' : ''} n${c.adj}`}
              aria-label={label(c, i)}
              onClick={() => onCellClick(i)}
              onContextMenu={(e) => { e.preventDefault(); doFlag(i); }}
              onPointerDown={(e) => onPointerDown(i, e)} onPointerUp={cancelPress} onPointerLeave={cancelPress} onPointerCancel={cancelPress}
            >
              {c.revealed ? (c.mine ? '✹' : c.adj || '') : c.flagged ? '⚑' : ''}
            </button>
          ))}
        </div>
        {over && (
          <Overlay title={b.status === 'won' ? 'Field cleared!' : 'Boom! You hit a mine'} actions={<button className="btn" onClick={onRestart}>Play again</button>}>
            {b.status === 'won' ? `Time ${fmtTime(finalTime)}.${newBest ? ' New best time!' : ''}` : 'Mines are shown. Try again?'}
          </Overlay>
        )}
      </div>
    </div>
  );
}
