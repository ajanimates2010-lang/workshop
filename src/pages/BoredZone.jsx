import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { GAMES, CATEGORIES, getGame, formatBest } from '../games/registry.js';
import { getFavs, toggleFav, getPlayed, getAllScores, getAllStats } from '../storage/arcade.js';

function GameCard({ game, fav, onFav, compact }) {
  return (
    <article className={`card game-card ${compact ? 'compact' : ''}`} style={{ '--gc': game.color }}>
      <Link to={`/arcade/${game.id}`} className="game-card-link" aria-label={`Play ${game.title}`}>
        <span className={`game-art art-${game.id}`} aria-hidden="true"><span className="game-icon"><Icon name={game.icon} size={30} /></span></span>
        <h3>{game.title}</h3>
        <span className="badge">{game.category}</span>
        {!compact && <p className="muted">{game.blurb}</p>}
      </Link>
      <div className="game-card-actions">
        <Link className="btn" to={`/arcade/${game.id}`}><Icon name="Play" size={18} /> Play</Link>
        <button className="icon-btn" aria-pressed={fav} aria-label={fav ? `Remove ${game.title} from favourites` : `Add ${game.title} to favourites`} onClick={() => onFav(game.id)}>
          <Icon name="Heart" fill={fav ? 'currentColor' : 'none'} />
        </button>
      </div>
    </article>
  );
}

function HighScores() {
  const scores = getAllScores(), stats = getAllStats();
  const rows = [];
  GAMES.forEach((g) => g.difficulties.forEach((d) => {
    if (g.scoreType === 'record') {
      const s = stats[`${g.id}:${d.id}`];
      if (s) rows.push({ key: `${g.id}${d.id}`, game: g.title, mode: d.label, label: 'Record', value: d.id === 'two' ? `X ${s.w} · O ${s.l} · Draw ${s.d}` : `W ${s.w} · L ${s.l} · D ${s.d}` });
    } else {
      const s = scores[g.id]?.[d.id];
      if (s) rows.push({ key: `${g.id}${d.id}`, game: g.title, mode: d.label, label: g.scoreLabel, value: formatBest(g, s.value) });
    }
  }));
  if (!rows.length) return <div className="empty"><strong>No scores yet</strong>Play a game and your best results are kept here, on this device only.</div>;
  return (
    <div className="table-scroll">
      <table className="scores-table">
        <thead><tr><th scope="col">Game</th><th scope="col">Mode</th><th scope="col">Measure</th><th scope="col">Best</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.key}><th scope="row">{r.game}</th><td>{r.mode}</td><td>{r.label}</td><td>{r.value}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

export default function BoredZone() {
  const nav = useNavigate();
  const [favs, setFavs] = useState(getFavs);
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const played = getPlayed().map(getGame).filter(Boolean);

  const onFav = (id) => setFavs(toggleFav(id).favs);
  const quickPlay = () => {
    const pool = GAMES.filter((g) => g.id !== played[0]?.id);
    const g = (pool.length ? pool : GAMES)[Math.floor(Math.random() * (pool.length || GAMES.length))];
    nav(`/arcade/${g.id}`);
  };
  const filters = ['All', 'Favourites', ...CATEGORIES];
  const shown = useMemo(() => GAMES.filter((game) => (filter === 'All' || (filter === 'Favourites' ? favs.includes(game.id) : game.category === filter))
    && (!query.trim() || `${game.title} ${game.category} ${game.blurb} ${game.howTo}`.toLowerCase().includes(query.trim().toLowerCase()))), [favs, filter, query]);

  return (
    <div className="container bored-zone" style={{ '--accent': 'var(--bored)' }}>
      <div className="page-head">
        <div className="zone-hero">
          <h1>Arcade</h1>
          <p className="lead muted">Eight playable games, with local favourites and records. Pick one, learn its controls, and play right here.</p>
          <button className="btn" onClick={quickPlay} style={{ '--c': 'var(--bored)', color: '#fff' }}><Icon name="Shuffle" size={18} /> Random Quick Play</button>
        </div>
      </div>

      <section className="section" aria-labelledby="feat-h">
        <div className="section-head"><h2 id="feat-h">Featured</h2></div>
        <div className="grid zones">{GAMES.filter((g) => g.featured).map((g) => <GameCard key={g.id} game={g} fav={favs.includes(g.id)} onFav={onFav} />)}</div>
      </section>

      <section className="section" aria-labelledby="recent-h">
        <div className="section-head"><h2 id="recent-h">Recently played</h2></div>
        {played.length === 0
          ? <div className="empty"><strong>Nothing played yet</strong>Games you play show up here.</div>
          : <div className="grid tiles">{played.map((g) => <GameCard key={g.id} game={g} compact fav={favs.includes(g.id)} onFav={onFav} />)}</div>}
      </section>

      <section className="section" aria-labelledby="all-h">
        <div className="section-head"><h2 id="all-h">All games</h2></div>
        <div className="chips" role="group" aria-label="Filter games">
          {filters.map((f) => <button key={f} type="button" className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>)}
        </div>
        <div className="arcade-search"><label htmlFor="arcade-search">Search games</label><input id="arcade-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Game, category, or instructions" /></div>
        {shown.length === 0
          ? <div className="empty"><strong>{filter === 'Favourites' ? 'No favourites yet' : 'No games here'}</strong>{filter === 'Favourites' ? 'Tap the heart on a game to add it.' : 'Try another filter.'}</div>
          : <div className="grid zones">{shown.map((g) => <GameCard key={g.id} game={g} fav={favs.includes(g.id)} onFav={onFav} />)}</div>}
      </section>

      <section className="section" aria-labelledby="hs-h">
        <div className="section-head"><div><h2 id="hs-h"><Icon name="Trophy" size={22} /> High scores</h2><p>Saved in this browser only.</p></div></div>
        <HighScores />
      </section>
    </div>
  );
}
