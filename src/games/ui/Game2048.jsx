import { useRef, useState } from 'react';
import { newGame, move } from '../logic/g2048.js';
import { useKeys, keyToDir, useSwipe } from '../hooks.js';
import { getBest, submitScore } from '../../storage/arcade.js';
import { play } from '../../services/sfx.js';
import { Hud, Overlay, useOnce } from './parts.jsx';

export default function Game2048({ game, difficulty, onPlay, onRestart }) {
  const [s, setS] = useState(() => newGame());
  const [best, setBest] = useState(() => getBest(game.id, difficulty));
  const [keepGoing, setKeepGoing] = useState(false);
  const area = useRef(null);
  const noteStart = useOnce(onPlay);

  const doMove = (dir) => {
    if (s.over || (s.won && !keepGoing)) return;
    const next = move(s, dir);
    if (next === s) return;
    noteStart();
    setS(next);
    play('move');
    if (next.score > (best ?? 0)) { const r = submitScore(game.id, difficulty, next.score, 'high'); setBest(r.best); }
    if (next.won && !s.won) play('win'); else if (next.over) play('lose');
  };

  useKeys((e) => { const d = keyToDir(e); if (d) { e.preventDefault(); doMove(d); } });
  useSwipe(area, doMove);

  const showWin = s.won && !keepGoing && !s.over;
  return (
    <div className="game-body">
      <Hud items={[{ label: 'Score', value: s.score }, { label: 'Best', value: best ?? '—' }]} />
      <div className="board-wrap" ref={area} style={{ maxWidth: 440 }}>
        <div className="g2048" role="grid" aria-label="2048 board">
          {s.grid.flat().map((v, i) => (
            <div key={i} role="gridcell" className={`tile2048 ${v ? `t-${v > 2048 ? 'big' : v}` : 'empty'}`} aria-label={v ? String(v) : 'empty'}>{v || ''}</div>
          ))}
        </div>
        {showWin && (
          <Overlay title="You reached 2048!" actions={<><button className="btn" onClick={() => setKeepGoing(true)}>Keep going</button><button className="btn ghost" onClick={onRestart}>New game</button></>}>
            Score {s.score}.
          </Overlay>
        )}
        {s.over && (
          <Overlay title="No moves left" actions={<button className="btn" onClick={onRestart}>New game</button>}>
            Final score {s.score}.{s.score > 0 && s.score >= (best ?? 0) ? ' That is your best!' : ''}
          </Overlay>
        )}
      </div>
    </div>
  );
}
