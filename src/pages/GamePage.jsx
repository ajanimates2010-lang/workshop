import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { getGame } from '../games/registry.js';
import { award } from '../storage/achievements.js';
import { getDifficulty, setDifficulty, getFavs, toggleFav, markPlayed } from '../storage/arcade.js';
import { isMuted, setMuted } from '../services/sfx.js';
import ErrorBoundary from '../components/ErrorBoundary.jsx';

const cache = {};
const lazyFor = (g) => (cache[g.id] ||= lazy(g.load));

function GameView({ game }) {
  const Game = useMemo(() => lazyFor(game), [game]);
  const saved = getDifficulty(game.id, game.defaultDifficulty);
  const [diff, setDiff] = useState(game.difficulties.some((d) => d.id === saved) ? saved : game.defaultDifficulty);
  const [runId, setRunId] = useState(0);
  const [paused, setPaused] = useState(false);
  const [favs, setFavs] = useState(getFavs);
  const [muted, setMutedState] = useState(isMuted);
  const [isFs, setIsFs] = useState(false);
  const [note, setNote] = useState('');
  const wrap = useRef(null);
  const fsOk = typeof document !== 'undefined' && !!document.fullscreenEnabled;
  const isFav = favs.includes(game.id);
  // After a mouse/touch click, drop focus from the toolbar button so Space/arrow keys reach the game.
  // Keyboard activation (detail === 0) keeps focus so keyboard users are not lost.
  const tb = (fn) => (e) => { fn(e); if (e.detail > 0) e.currentTarget.blur(); };

  useEffect(() => { document.title = `${game.title} — The Workshop`; return () => { document.title = 'The Workshop — Learn. Play. Create.'; }; }, [game]);
  useEffect(() => {
    const f = () => setIsFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);

  const restart = () => { setPaused(false); setRunId((r) => r + 1); };
  const changeDiff = (e) => { setDiff(e.target.value); setDifficulty(game.id, e.target.value); restart(); };
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await wrap.current.requestFullscreen();
    } catch { setNote('Fullscreen was blocked by your browser.'); }
  };
  const onFav = () => { const r = toggleFav(game.id); setFavs(r.favs); setNote(r.saved ? '' : 'Could not save favourites (browser storage unavailable).'); };

  return (
    <div className="container game-page">
      <div className="page-head game-head" style={{ '--accent': 'var(--bored)' }}>
        <Link to="/arcade" className="back-link"><Icon name="ArrowLeft" size={18} /> Arcade</Link>
        <div className="game-title-row">
          <h1>{game.title}</h1>
          <button className="icon-btn" aria-pressed={isFav} aria-label={isFav ? `Remove ${game.title} from favourites` : `Add ${game.title} to favourites`} onClick={onFav}>
            <Icon name="Heart" fill={isFav ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      <div className="game-wrap" ref={wrap}>
        <div className="game-toolbar">
          {game.difficulties.length > 1 && (
            <div className="tb-field">
              <label htmlFor="diff">Difficulty</label>
              <select id="diff" value={diff} onChange={changeDiff}>
                {game.difficulties.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
              </select>
            </div>
          )}
          <button className="btn ghost" onClick={tb(restart)}><Icon name="RotateCcw" size={18} /> Restart</button>
          {game.pause && (
            <button className="btn ghost" aria-pressed={paused} onClick={tb(() => setPaused((p) => !p))}>
              <Icon name={paused ? 'Play' : 'Pause'} size={18} /> {paused ? 'Resume' : 'Pause'}
            </button>
          )}
          <button className="btn ghost" aria-pressed={muted} onClick={tb(() => { setMuted(!muted); setMutedState(!muted); })}>
            <Icon name={muted ? 'VolumeX' : 'Volume2'} size={18} /> {muted ? 'Sound off' : 'Sound on'}
          </button>
          {fsOk && (
            <button className="btn ghost" onClick={tb(toggleFullscreen)}>
              <Icon name={isFs ? 'Minimize' : 'Maximize'} size={18} /> {isFs ? 'Exit fullscreen' : 'Fullscreen'}
            </button>
          )}
        </div>
        {note && <div className="notice warn" role="status">{note}</div>}
        <ErrorBoundary>
          <Suspense fallback={<div className="muted" role="status">Loading game…</div>}>
            <Game key={`${runId}-${diff}`} game={game} difficulty={diff} paused={paused} setPaused={setPaused} onPlay={() => { markPlayed(game); award('first-game-played'); }} onRestart={restart} />
          </Suspense>
        </ErrorBoundary>
      </div>

      <section className="card how" aria-labelledby="how-h">
        <h2 id="how-h">How to play</h2>
        <p>{game.howTo}</p>
        <table className="controls-table">
          <caption className="visually-hidden">Controls</caption>
          <thead><tr><th scope="col">Input</th><th scope="col">Action</th></tr></thead>
          <tbody>{game.controls.map(([k, a]) => <tr key={k}><th scope="row">{k}</th><td>{a}</td></tr>)}</tbody>
        </table>
      </section>
    </div>
  );
}

export default function GamePage() {
  const { gameId } = useParams();
  const game = getGame(gameId);
  if (!game) {
    return (
      <div className="container section"><div className="card">
        <h1>Game not found</h1><p className="muted">There is no game called “{gameId}”.</p>
        <Link className="btn" to="/arcade">Back to the arcade</Link>
      </div></div>
    );
  }
  return <GameView key={game.id} game={game} />;
}
