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
          <p className="lead muted">Pick a template, change how it plays and looks, and test it instantly. Projects save automatically in this browser and export as a ZIP that runs offline.</p>
          <p><Link className="btn ghost" to="/studio/projects"><Icon name="FolderOpen" size={18} /> My projects</Link></p>
          <p><Link className="btn" to="/studio/scene/new"><Icon name="Shapes" size={18} /> Create a scene</Link></p>
        </div>
      </div>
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
          <li>Inside any editor, the <strong>Component library</strong> applies ready-made characters, backgrounds, colour themes, difficulty presets and sound styles in one click.</li>
        </ul>
      </section>
    </div>
  );
}
