import { useEffect, useRef, useState } from 'react';
import { Star, Heart, Moon, Sun, Cloud, Zap, Flame, Leaf, Bell, Anchor, Gem, Music } from 'lucide-react';
import { SIZES, createMemory, flip, isMismatch, resolveMismatch } from '../logic/memory.js';
import { getBest, submitScore } from '../../storage/arcade.js';
import { play } from '../../services/sfx.js';
import { Hud, Overlay, useOnce } from './parts.jsx';

const SYMBOLS = [Star, Heart, Moon, Sun, Cloud, Zap, Flame, Leaf, Bell, Anchor, Gem, Music];
const HUES = [45, 340, 250, 30, 200, 55, 15, 140, 280, 190, 310, 100];

export default function MemoryMatch({ game, difficulty, onPlay, onRestart }) {
  const size = SIZES[difficulty] || SIZES.easy;
  const [s, setS] = useState(() => createMemory(size.pairs));
  const [best, setBest] = useState(() => getBest(game.id, difficulty));
  const [newBest, setNewBest] = useState(false);
  const noteStart = useOnce(onPlay);
  const done = useRef(false);

  const onFlip = (i) => {
    const next = flip(s, i);
    if (next === s) return;
    noteStart(); play('click');
    if (next.matches > s.matches) play('eat');
    setS(next);
  };

  // Mismatched pair stays visible briefly, then flips back.
  useEffect(() => {
    if (!isMismatch(s)) return undefined;
    const id = setTimeout(() => setS((cur) => resolveMismatch(cur)), 800);
    return () => clearTimeout(id);
  }, [s]);

  useEffect(() => {
    if (s.status !== 'won' || done.current) return;
    done.current = true;
    play('win');
    const r = submitScore(game.id, difficulty, s.moves, 'low');
    setBest(r.best); setNewBest(r.isNew);
  }, [s.status]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="game-body">
      <Hud items={[{ label: 'Moves', value: s.moves }, { label: 'Pairs', value: `${s.matches}/${s.pairs}` }, { label: 'Best', value: best ?? '—' }]} />
      <div className="board-wrap" style={{ maxWidth: size.cols * 110 }}>
        <div className="mem-grid" style={{ gridTemplateColumns: `repeat(${size.cols}, 1fr)` }} role="grid" aria-label="Memory cards">
          {s.cards.map((c, i) => {
            const up = c.matched || s.flipped.includes(i);
            const Icon = SYMBOLS[c.symbol];
            return (
              <button
                key={i} type="button" role="gridcell"
                className={`mem-card ${up ? 'up' : ''} ${c.matched ? 'matched' : ''}`}
                style={up ? { '--hue': HUES[c.symbol] } : undefined}
                onClick={() => onFlip(i)}
                aria-label={up ? `Card ${i + 1}, symbol ${c.symbol + 1}${c.matched ? ', matched' : ''}` : `Card ${i + 1}, face down`}
              >
                {up ? <Icon size={30} aria-hidden="true" /> : <span aria-hidden="true">?</span>}
              </button>
            );
          })}
        </div>
        {s.status === 'won' && (
          <Overlay title="All pairs found!" actions={<button className="btn" onClick={onRestart}>Play again</button>}>
            {s.moves} moves.{newBest ? ' New best!' : ''}
          </Overlay>
        )}
      </div>
    </div>
  );
}
