import { useEffect, useRef, useState } from 'react';
import { result, aiMove } from '../logic/tictactoe.js';
import { useKeys } from '../hooks.js';
import { getStats, bumpStat } from '../../storage/arcade.js';
import { play } from '../../services/sfx.js';
import { Hud, useOnce } from './parts.jsx';

export default function TicTacToe({ game, difficulty, onPlay, onRestart }) {
  const two = difficulty === 'two';
  const [board, setBoard] = useState(Array(9).fill(null));
  const [turn, setTurn] = useState('X');
  const [stats, setStats] = useState(() => getStats(game.id, difficulty));
  const noteStart = useOnce(onPlay);
  const res = result(board);
  const recorded = useRef(false);
  const aiTimer = useRef(null);

  const place = (i) => {
    if (res || board[i]) return;
    if (!two && turn !== 'X') return;
    noteStart(); play('click');
    const b = board.slice(); b[i] = turn;
    setBoard(b); setTurn(turn === 'X' ? 'O' : 'X');
  };

  // Computer replies after a short delay so the move is visible.
  useEffect(() => {
    if (two || res || turn !== 'O') return undefined;
    aiTimer.current = setTimeout(() => {
      const i = aiMove(board, 'O', 'X', difficulty);
      if (i < 0) return;
      const b = board.slice(); b[i] = 'O';
      play('move'); setBoard(b); setTurn('X');
    }, 350);
    return () => clearTimeout(aiTimer.current);
  }, [turn, board, res, two, difficulty]);

  // Record the result exactly once per game.
  useEffect(() => {
    if (!res || recorded.current) return;
    recorded.current = true;
    const key = res.player === 'draw' ? 'd' : res.player === 'X' ? 'w' : 'l';
    bumpStat(game.id, difficulty, key);
    setStats(getStats(game.id, difficulty));
    play(res.player === 'draw' ? 'click' : (two || res.player === 'X') ? 'win' : 'lose');
  }, [res]); // eslint-disable-line react-hooks/exhaustive-deps

  useKeys((e) => { if (/^[1-9]$/.test(e.key)) place(Number(e.key) - 1); });

  const status = res
    ? res.player === 'draw' ? "It's a draw." : two ? `${res.player} wins!` : res.player === 'X' ? 'You win!' : 'The computer wins.'
    : two ? `${turn}'s turn` : turn === 'X' ? 'Your turn (X)' : 'Computer is thinking…';
  const labels = two ? ['X wins', 'O wins', 'Draws'] : ['Wins', 'Losses', 'Draws'];

  return (
    <div className="game-body">
      <Hud items={[{ label: labels[0], value: stats.w }, { label: labels[1], value: stats.l }, { label: labels[2], value: stats.d }]} />
      <p className="ttt-status" role="status" aria-live="polite">{status}</p>
      <div className="ttt" role="grid" aria-label="Tic-Tac-Toe board">
        {board.map((v, i) => (
          <button
            key={i} type="button" role="gridcell"
            className={`ttt-cell ${v ? `m-${v}` : ''} ${res?.line?.includes(i) ? 'win' : ''}`}
            onClick={() => place(i)}
            disabled={!!res || !!v || (!two && turn !== 'X')}
            aria-label={`Square ${i + 1}${v ? `, ${v}` : ', empty'}`}
          >{v}</button>
        ))}
      </div>
      {res && <button className="btn" onClick={onRestart}>Play again</button>}
    </div>
  );
}
