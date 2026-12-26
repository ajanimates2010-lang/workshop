import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import { EVENT } from '../storage/achievements.js';

// Announces achievements that were really unlocked by the user's actions. role="status" so screen readers hear it.
export default function AchievementToast() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const onAch = (e) => {
      const d = e.detail; const key = `${d.id}-${Date.now()}`;
      setItems((l) => [...l, { ...d, key }]);
      setTimeout(() => setItems((l) => l.filter((x) => x.key !== key)), 7000);
    };
    window.addEventListener(EVENT, onAch);
    return () => window.removeEventListener(EVENT, onAch);
  }, []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div className="toast" key={t.key} data-testid="achievement-toast">
          <Icon name="Trophy" size={22} />
          <div><strong>Achievement unlocked: {t.title}</strong>{!t.saved && <small> (could not be saved in this browser)</small>}<br /><Link to="/profile">See all achievements</Link></div>
          <button type="button" className="icon-btn" aria-label="Dismiss" onClick={() => setItems((l) => l.filter((x) => x.key !== t.key))}><Icon name="X" size={16} /></button>
        </div>
      ))}
    </div>
  );
}
