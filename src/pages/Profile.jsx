import { useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { getProfile, saveProfile, clearProfile } from '../storage/profile.js';
import { ACHIEVEMENTS, getUnlocked, resetAchievements } from '../storage/achievements.js';
import { getHistory } from '../quiz/progress.js';
import { getPlayed } from '../storage/arcade.js';
import { getFavourites } from '../storage/favourites.js';
import { store } from '../storage/projectStore.js';

export default function Profile() {
  const [name, setName] = useState(() => getProfile().name);
  const [msg, setMsg] = useState(null);
  const [unlocked, setUnlocked] = useState(getUnlocked);
  const [projects, setProjects] = useState(null); // null = loading, -1 = unavailable
  useEffect(() => { store.list().then((r) => setProjects(r.ok ? r.projects : -1)); }, []);
  const save = (e) => { e.preventDefault(); const r = saveProfile({ name }); setName(r.profile.name); setMsg(r.saved ? { kind: 'ok', text: 'Profile saved on this device.' } : { kind: 'err', text: 'NOT saved: this browser blocked local storage.' }); };
  const clear = () => { if (window.confirm('Remove your profile name from this device?')) { clearProfile(); setName(''); setMsg({ kind: 'ok', text: 'Profile cleared.' }); } };
  const resetAch = () => { if (window.confirm('Lock all achievements again? Your quizzes, games and projects are not affected.')) { resetAchievements(); setUnlocked(getUnlocked()); } };
  const list = Array.isArray(projects) ? projects : [];
  const stats = [
    ['Quizzes finished', getHistory().length],
    ['Arcade games played', getPlayed().length],
    ['Projects saved', projects === null ? '…' : projects === -1 ? 'n/a' : list.length],
    ['Games exported', projects === null ? '…' : projects === -1 ? 'n/a' : list.filter((p) => p.exportedAt).length],
    ['Remixes', projects === null ? '…' : projects === -1 ? 'n/a' : list.filter((p) => p.remixOf).length],
    ['Favourites', getFavourites().length],
  ];
  const n = Object.keys(unlocked).length;
  return (
    <div className="container">
      <div className="page-head"><h1>Profile and achievements</h1><p className="lead muted">A local profile: it lives only in this browser. There are no accounts, no leaderboards and no other users.</p></div>
      <section className="section" aria-labelledby="pn-h">
        <h2 id="pn-h">Creator name</h2>
        <form onSubmit={save} className="dev-actions" style={{ alignItems: 'end' }}>
          <div className="dev-field"><label htmlFor="pname">Display name</label><input id="pname" type="text" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} aria-describedby="pname-h" /><small id="pname-h" className="muted">Used as the default copyright holder of new projects and as the author of your remixes.</small></div>
          <button type="submit" className="btn">Save</button>
          <button type="button" className="btn ghost" onClick={clear}>Clear</button>
        </form>
        {msg && <div className={`notice ${msg.kind === 'ok' ? 'ok' : 'warn'}`} role={msg.kind === 'err' ? 'alert' : 'status'}>{msg.text}</div>}
      </section>
      <section className="section" aria-labelledby="st-h">
        <h2 id="st-h">Your activity</h2><p className="muted">Counted from data stored in this browser.</p>
        <div className="stat-grid">{stats.map(([k, v]) => <div key={k}><b>{v}</b>{k}</div>)}</div>
      </section>
      <section className="section" aria-labelledby="ac-h">
        <h2 id="ac-h">Achievements ({n}/{ACHIEVEMENTS.length})</h2>
        <ul className="ach-list">
          {ACHIEVEMENTS.map((a) => (
            <li key={a.id} className={`ach ${unlocked[a.id] ? 'on' : 'off'}`} data-testid="ach" data-unlocked={unlocked[a.id] ? 'yes' : 'no'}>
              <Icon name={unlocked[a.id] ? a.icon : 'Lock'} size={26} />
              <div><strong>{a.title}</strong><br /><span className="muted">{a.description}</span><br /><small>{unlocked[a.id] ? `Unlocked ${new Date(unlocked[a.id]).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}` : 'Locked'}</small></div>
            </li>
          ))}
        </ul>
        <p><button type="button" className="btn ghost" onClick={resetAch} disabled={n === 0}>Lock all again</button></p>
      </section>
    </div>
  );
}
