import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { TEMPLATE_LIST } from '../engine/templates/index.js';

const ICONS = { platformer: 'Blocks', runner: 'Zap', topdown: 'Compass', shooter: 'Rocket', puzzle: 'Puzzle' };

export default function Developers() {
  return (
    <div className="container" style={{ '--accent': 'var(--developers)' }}>
      <div className="page-head">
        <div className="zone-hero">
          <h1>Studio</h1>
          <p className="lead muted">Build a playable 2D or 3D level with blocks, hostiles, moving platforms, quests and an exit door. Your projects save in this browser.</p>
          <p><Link className="btn ghost" to="/studio/projects"><Icon name="FolderOpen" size={18} /> My projects</Link></p>
          <p><Link className="btn" to="/studio/level/new"><Icon name="Blocks" size={18} /> Create a level</Link></p>
          <p><Link className="btn ghost" to="/studio/scene/new"><Icon name="Shapes" size={18} /> Create an advanced scene</Link></p>
        </div>
      </div>
      <h2>Classic game templates</h2>
      <div className="grid zones">
        {TEMPLATE_LIST.map((t) => (
          <article key={t.id} className="card tpl-card">
            <span className="game-icon" style={{ '--gc': 'var(--developers)' }}><Icon name={ICONS[t.id]} size={30} /></span>
            <h2>{t.name}</h2>
            <p className="muted">{t.description}</p>
            <dl className="tpl-controls">
              {t.controls.slice(0, 3).map(([a, b]) => (<div key={a}><dt>{a}</dt><dd>{b}</dd></div>))}
            </dl>
            <Link className="btn" to={`/studio/editor/${t.id}`}><Icon name="Hammer" size={18} /> Customize</Link>
          </article>
        ))}
      </div>
      <section className="section" aria-labelledby="more-h">
        <h2 id="more-h">More ways to start</h2>
        <ul className="checklist">
          <li><Link to="/explore">Game library</Link> — play and remix built-in examples, or show your own games and favourites.</li>
          <li><Link to="/studio/projects">My projects</Link> — your saved games, drafts, remixes and exports.</li>
          <li>In the classic game template editor, the <strong>Component library</strong> applies characters, backgrounds, colour themes, difficulty presets and sound styles.</li>
        </ul>
      </section>
    </div>
  );
}
