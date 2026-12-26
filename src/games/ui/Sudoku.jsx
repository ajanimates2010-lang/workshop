import { useEffect, useRef, useState } from 'react';
import { generateSudoku, isSolved, wrongEntries } from '../logic/sudoku.js';
import { getBest, submitScore } from '../../storage/arcade.js';
import { play } from '../../services/sfx.js';
import { useKeys } from '../hooks.js';
import { Hud, useOnce } from './parts.jsx';

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export default function Sudoku({ game, difficulty, onPlay, onRestart }) {
  const [{ puzzle, solution, removed }] = useState(() => generateSudoku(difficulty));
  const [board, setBoard] = useState(puzzle);
  const [selected, setSelected] = useState(40);
  const [seconds, setSeconds] = useState(0);
  const [message, setMessage] = useState('Select a blank square, then enter a number.');
  const [best, setBest] = useState(() => getBest(game.id, difficulty));
  const [newBest, setNewBest] = useState(false);
  const noteStart = useOnce(onPlay);
  const fixed = useRef(new Set(puzzle.flatMap((value, index) => value ? [index] : [])));
  const boardRef = useRef(null);
  const cellRefs = useRef([]);
  const recorded = useRef(false);
  const solved = isSolved(board, solution);
  const errorCells = wrongEntries(board, solution);
  const selectedValue = board[selected];
  const row = Math.floor(selected / 9), col = selected % 9;

  useEffect(() => {
    if (boardRef.current?.contains(document.activeElement)) cellRefs.current[selected]?.focus();
  }, [selected]);

  useEffect(() => {
    if (solved) return undefined;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [solved]);

  useEffect(() => {
    if (!solved || recorded.current) return;
    recorded.current = true;
    const result = submitScore(game.id, difficulty, seconds, 'low');
    setBest(result.saved ? result.best : getBest(game.id, difficulty));
    setNewBest(result.isNew);
    setMessage(result.saved ? 'Puzzle complete.' : 'Puzzle complete, but browser storage blocked the best-time save.');
    play('win');
  }, [solved, seconds, game.id, difficulty]);

  const enterDigit = (digit) => {
    if (solved || fixed.current.has(selected)) { setMessage('Choose a blank square first.'); return; }
    noteStart(); play('click');
    setBoard((current) => { const next = current.slice(); next[selected] = digit; return next; });
    setMessage(digit === solution[selected] ? 'Correct number.' : 'Incorrect number. Try another digit.');
  };
  const clearCell = () => {
    if (solved || fixed.current.has(selected)) return;
    noteStart(); setBoard((current) => { const next = current.slice(); next[selected] = 0; return next; });
    setMessage('Selected square cleared.');
  };

  useKeys((event) => {
    if (solved) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); setSelected((index) => Math.floor(index / 9) * 9 + Math.max(0, index % 9 - 1)); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); setSelected((index) => Math.floor(index / 9) * 9 + Math.min(8, index % 9 + 1)); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setSelected((index) => (Math.max(0, Math.floor(index / 9) - 1) * 9) + index % 9); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); setSelected((index) => (Math.min(8, Math.floor(index / 9) + 1) * 9) + index % 9); }
    else if (/^[1-9]$/.test(event.key)) enterDigit(Number(event.key));
    else if (event.key === 'Backspace' || event.key === 'Delete') clearCell();
  }, !solved);

  const isRelated = (index) => {
    const r = Math.floor(index / 9), c = index % 9;
    return r === row || c === col || (Math.floor(r / 3) === Math.floor(row / 3) && Math.floor(c / 3) === Math.floor(col / 3));
  };

  return (
    <div className="game-body sudoku-body">
      <Hud items={[{ label: 'Difficulty', value: difficulty }, { label: 'Time', value: clock(seconds) }, { label: 'Best', value: best == null ? '—' : clock(best) }]} />
      <p className="ttt-status" role="status" aria-live="polite">{solved ? `Solved in ${clock(seconds)}${newBest ? ' · new best time' : ''}!` : message}</p>
      <div className="sudoku-layout">
        <div className="sudoku-board" ref={boardRef} role="grid" aria-rowcount={9} aria-colcount={9} aria-label={`Sudoku ${difficulty} puzzle`}>
          {Array.from({ length: 9 }, (_, r) => <div className="sudoku-row" role="row" key={r}>{Array.from({ length: 9 }, (_, c) => {
            const index = r * 9 + c, value = board[index];
            const classes = [
              'sudoku-cell', fixed.current.has(index) ? 'given' : 'editable',
              index === selected ? 'selected' : '', isRelated(index) && index !== selected ? 'related' : '',
              value && value === selectedValue && index !== selected ? 'same-number' : '',
              errorCells.has(index) ? 'incorrect' : '', c === 2 || c === 5 ? 'box-right' : '',
            ].filter(Boolean).join(' ');
            return <button key={index} ref={(element) => { cellRefs.current[index] = element; }} type="button" role="gridcell" className={classes} tabIndex={index === selected ? 0 : -1} aria-selected={index === selected} aria-label={`Row ${r + 1}, column ${c + 1}${value ? `, ${value}${fixed.current.has(index) ? ', given' : ''}${errorCells.has(index) ? ', incorrect' : ''}` : ', empty'}`} onClick={() => setSelected(index)}>{value || ''}</button>;
          })}</div>)}
        </div>
        <div className="sudoku-controls" role="group" aria-label="Enter a number">
          <div className="sudoku-numbers">{Array.from({ length: 9 }, (_, i) => <button key={i} type="button" className="btn ghost" disabled={solved || fixed.current.has(selected)} aria-label={`Enter ${i + 1}`} onClick={() => enterDigit(i + 1)}>{i + 1}</button>)}</div>
          <button type="button" className="btn ghost" disabled={solved || fixed.current.has(selected)} onClick={clearCell}>Clear selected square</button>
          <p className="small muted">{removed} empty squares · one unique solution · local puzzle</p>
        </div>
      </div>
      {solved && <button className="btn" onClick={onRestart}>New puzzle</button>}
    </div>
  );
}
