import { useEffect, useRef, useState } from 'react';
import { aiMove, createBoard, dropDisc, result } from '../logic/connectFour.js';
import { useKeys } from '../hooks.js';
import { getStats, bumpStat } from '../../storage/arcade.js';
import { play } from '../../services/sfx.js';
import { Hud, useOnce } from './parts.jsx';

export default function ConnectFour({ game, difficulty, onPlay, onRestart }) {
  const two = difficulty === 'two';
  const [board, setBoard] = useState(createBoard);
  const [turn, setTurn] = useState('R');
  const [stats, setStats] = useState(() => getStats(game.id, difficulty));
  const noteStart = useOnce(onPlay);
  const end = result(board);
  const recorded = useRef(false);
  const aiTimer = useRef(null);

  const place = (column) => {
    if (end || (!two && turn !== 'R')) return;
    const move = dropDisc(board, column, turn);
    if (!move) return;
    noteStart(); play('click'); setBoard(move.board); setTurn(turn === 'R' ? 'Y' : 'R');
  };

  useEffect(() => {
    if (two || end || turn !== 'Y') return undefined;
    aiTimer.current = setTimeout(() => {
      const column = aiMove(board, 'Y', 'R', difficulty);
      const move = dropDisc(board, column, 'Y');
      if (move) { play('move'); setBoard(move.board); setTurn('R'); }
    }, 320);
    return () => clearTimeout(aiTimer.current);
  }, [board, difficulty, end, turn, two]);

  useEffect(() => {
    if (!end || recorded.current) return;
    recorded.current = true;
    const key = end.player === 'draw' ? 'd' : end.player === 'R' ? 'w' : 'l';
    bumpStat(game.id, difficulty, key); setStats(getStats(game.id, difficulty));
    play(end.player === 'draw' ? 'click' : (two || end.player === 'R') ? 'win' : 'lose');
  }, [end, game.id, difficulty, two]);

  useKeys((event) => { if (/^[1-7]$/.test(event.key)) place(Number(event.key) - 1); }, !end && (two || turn === 'R'));

  const status = end
    ? end.player === 'draw' ? 'The board is full. Draw game.' : two ? `${end.player === 'R' ? 'Red' : 'Yellow'} wins!` : end.player === 'R' ? 'You win!' : 'The computer wins.'
    : two ? `${turn === 'R' ? 'Red' : 'Yellow'} to move` : turn === 'R' ? 'Your turn (red)' : 'Computer is thinking…';
  const labels = two ? ['Red wins', 'Yellow wins', 'Draws'] : ['Wins', 'Losses', 'Draws'];

  return (
    <div className="game-body connect4-body">
      <Hud items={[{ label: labels[0], value: stats.w }, { label: labels[1], value: stats.l }, { label: labels[2], value: stats.d }]} />
      <p className="ttt-status" role="status" aria-live="polite">{status}</p>
      <div className="connect4-drop" role="group" aria-label="Choose a column">
        {Array.from({ length: 7 }, (_, column) => <button key={column} type="button" className="btn ghost" aria-label={`Drop ${turn === 'R' ? 'red' : 'yellow'} disc in column ${column + 1}`} disabled={!!end || (!two && turn !== 'R') || !!board[column]} onClick={() => place(column)}>{column + 1}</button>)}
      </div>
      <div className="connect4-grid" role="grid" aria-label="Connect Four board" aria-rowcount={6} aria-colcount={7}>
        {Array.from({ length: 6 }, (_, row) => <div key={row} className="connect4-row" role="row">{Array.from({ length: 7 }, (_, column) => {
          const index = row * 7 + column, value = board[index];
          return <div key={index} role="gridcell" className={`connect4-cell${value ? ` disc-${value.toLowerCase()}` : ''}${end?.line.includes(index) ? ' win' : ''}`} aria-label={`Row ${row + 1}, column ${column + 1}${value ? `, ${value === 'R' ? 'red' : 'yellow'}` : ', empty'}`}><span /></div>;
        })}</div>)}
      </div>
      <p className="muted small">Choose a column above or press keys 1–7. First to connect four discs in any direction wins.</p>
      {end && <button className="btn" onClick={onRestart}>Play again</button>}
    </div>
  );
}
