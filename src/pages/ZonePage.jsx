import { Link, Navigate } from 'react-router-dom';
import { ZONES } from '../utils/registry.js';
import Icon from '../components/Icon.jsx';

export default function ZonePage({ zoneId }) {
  const zone = ZONES.find((z) => z.id === zoneId);
  if (!zone) return <Navigate to="/" replace />;
  return (
    <div className="container" style={{ '--accent': `var(--${zone.id})` }}>
      <div className="page-head">
        <div className="zone-hero">
          <h1>{zone.name}</h1>
          <p className="lead muted">{zone.tagline} {zone.blurb}</p>
        </div>
      </div>
      <div className="card status-box">
        <span className="badge soon">Not built yet</span>
        <h2 style={{ marginTop: '.75rem' }}>Coming in milestone {zone.milestone}</h2>
        <p className="muted">This zone is not available in the current build. Here is what it will include:</p>
        <ul className="checklist">{zone.planned.map((p) => <li key={p}>{p}</li>)}</ul>
        <Link className="btn ghost" to="/"><Icon name="House" size={18} /> Back to Home</Link>
      </div>
    </div>
  );
}
