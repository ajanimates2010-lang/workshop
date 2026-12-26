import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import ZoneCard from '../components/ZoneCard.jsx';
import ComingSoonTiles from '../components/ComingSoonTiles.jsx';
import { DESTINATIONS, SUBJECTS } from '../utils/registry.js';
import { GAMES } from '../games/registry.js';
import { getRecent } from '../storage/recent.js';
import { loadPrefs, savePrefs } from '../storage/prefs.js';

function Onboarding() {
  const [hidden, setHidden] = useState(() => loadPrefs().onboardingDismissed);
  if (hidden) return null;
  return (
    <div className="banner" role="region" aria-label="Welcome">
      <p>
        <strong>New here?</strong> Start in Learn, Arcade, or Studio. Your projects and activity stay in this browser. Read <Link to="/help">How it works</Link> for details.
      </p>
      <button
        className="icon-btn"
        aria-label="Dismiss welcome message"
        onClick={() => { savePrefs({ onboardingDismissed: true }); setHidden(true); }}
      >
        <Icon name="X" />
      </button>
    </div>
  );
}

export default function Home() {
  const recent = getRecent();

  return (
    <>
      <section className="hero">
        <div className="container">
          <div className="hero-grid">
            <div>
              <span className="eyebrow"><Icon name="Sparkles" size={16} /> Browser workshop</span>
              <h1>
                The Workshop
                <span className="tagline"><span className="c">Create.</span> <span className="l">Learn.</span> <span className="p">Play.</span></span>
              </h1>
              <p className="lead">
                A private browser workshop for learning, playing, and building. Study with the tools available today, take a game break, or make a game of your own.
              </p>
              <div className="hero-actions">
                <Link className="btn" to="/learn">Start learning</Link>
                <Link className="btn ghost" to="/arcade">Visit the arcade</Link>
                <Link className="btn ghost" to="/studio">Build a game</Link>
              </div>
              <Onboarding />
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="pegboard">
                <div className="peg p"><Icon name="GraduationCap" size={40} /></div>
                <div className="peg b"><Icon name="Gamepad2" size={40} /></div>
                <div className="peg d"><Icon name="Hammer" size={40} /></div>
                <div className="peg dim"><Icon name="Puzzle" size={40} /></div>
                <div className="peg dim"><Icon name="Rocket" size={40} /></div>
                <div className="peg dim"><Icon name="Wrench" size={40} /></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="zones-h">
        <div className="container">
          <div className="section-head"><div><h2 id="zones-h">Five spaces, one workshop</h2><p>Move between learning, games, projects, and your personal settings.</p></div></div>
          <div className="grid zones">{DESTINATIONS.map((z) => <ZoneCard key={z.id} zone={z} />)}</div>
        </div>
      </section>

      <section className="section" aria-labelledby="games-h">
        <div className="container">
          <div className="section-head">
            <div><h2 id="games-h">Featured mini-games</h2><p>Eight games you can play right now.</p></div>
            <Link className="btn ghost" to="/arcade">Visit Arcade</Link>
          </div>
          <ComingSoonTiles items={GAMES.map((g) => ({ id: g.id, title: g.title, available: true, path: `/arcade/${g.id}` }))} />
        </div>
      </section>

      <section className="section" aria-labelledby="tools-h">
        <div className="container">
          <div className="section-head">
            <div><h2 id="tools-h">Learning tools</h2><p>Choose a subject for a practice quiz or create a printable worksheet.</p></div>
            <Link className="btn ghost" to="/learn">Visit Learn</Link>
          </div>
          <ComingSoonTiles items={SUBJECTS.map((x) => ({ id: x.id, title: x.title, available: true, path: `/learn/quiz?subject=${x.id}`, label: 'Practise' }))} />
        </div>
      </section>

      <section className="section" aria-labelledby="starter-h">
        <div className="container">
            <div className="section-head">
            <div><h2 id="starter-h">Examples and your games</h2><p>Play and remix built-in examples, or return to games you saved on this device.</p></div>
            <Link className="btn ghost" to="/explore">Open game library</Link>
          </div>
          <div className="card starter-callout"><strong>Ten playable examples are ready.</strong><span className="muted">Open the library to play them, remix one in Studio, or manage your local game list.</span><Link className="btn ghost" to="/explore">Browse examples and favourites</Link></div>
        </div>
      </section>

      <section className="section" aria-labelledby="recent-h">
        <div className="container">
          <div className="section-head"><div><h2 id="recent-h">Recently used</h2><p>Stored only on this device.</p></div></div>
          {recent.length === 0 ? (
            <div className="empty"><strong>Nothing yet</strong>Tools and games you use will show up here.</div>
          ) : (
            <ul className="grid tiles" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {recent.map((r) => (
                <li key={r.id}><Link className="card tile" to={r.path}><h3>{r.title}</h3><span className="badge">{r.zone}</span></Link></li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="section" aria-labelledby="how-h">
        <div className="container">
          <div className="section-head"><div><h2 id="how-h">How it works</h2></div><Link className="btn ghost" to="/help">Full help</Link></div>
          <ol className="steps">
            <li><h3>Pick a destination</h3><p className="muted">Learn, play, create, manage your work, or adjust the interface.</p></li>
            <li><h3>Everything stays local</h3><p className="muted">Settings, scores and projects are saved in your browser, not sent anywhere.</p></li>
            <li><h3>Make it yours</h3><p className="muted">Customize a template, preview it, and export a game you can run on your own.</p></li>
          </ol>
        </div>
      </section>
    </>
  );
}
