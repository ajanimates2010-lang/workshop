import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';

export default function ZoneCard({ zone }) {
  return (
    <Link to={zone.path} className={`card zone-card zone-${zone.id}`}>
      <span className="zone-icon"><Icon name={zone.icon} size={26} /></span>
      <h3>{zone.name}</h3>
      <strong>{zone.tagline}</strong>
      <p className="muted">{zone.blurb}</p>
      <span className="go">Open zone <Icon name="ArrowRight" size={18} /></span>
    </Link>
  );
}
