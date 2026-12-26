import { Link } from 'react-router-dom';

// Available items link to their page; planned items are shown honestly and are not clickable.
export default function ComingSoonTiles({ items, milestone }) {
  return (
    <ul className="grid tiles" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
      {items.map((it) => (
        <li key={it.id}>
          {it.available ? (
            <Link className="card tile" to={it.path}><h3>{it.title}</h3><span className="badge">{it.label || 'Play now'}</span></Link>
          ) : (
            <div className="card tile"><h3>{it.title}</h3><span className="badge soon">{`Planned · milestone ${milestone}`}</span></div>
          )}
        </li>
      ))}
    </ul>
  );
}
