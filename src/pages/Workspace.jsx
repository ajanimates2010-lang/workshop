import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { store } from '../storage/projectStore.js';
import { getHistory } from '../quiz/progress.js';
import { getFavourites } from '../storage/favourites.js';
import { getRecent } from '../storage/recent.js';
import { getPlayed } from '../storage/arcade.js';
import { getStudyData, studyTopicKey } from '../storage/study.js';
import { SUBJECTS } from '../quiz/bank/index.js';
import { serializeStudyBackup } from '../storage/study.js';
import { downloadText } from '../utils/download.js';

const when = (time) => new Date(time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

function QuickLink({ to, icon, title, text }) {
  return <Link className="card workspace-link" to={to}><span className="settings-icon"><Icon name={icon} /></span><span><strong>{title}</strong><small className="muted">{text}</small></span><Icon name="ArrowRight" size={18} /></Link>;
}

export default function Workspace() {
  const [projects, setProjects] = useState({ phase: 'loading', items: [] });
  const history = getHistory();
  const recent = getRecent();
  const favourites = getFavourites();
  const played = getPlayed();
  const study = getStudyData();
  const topicsByKey = new Map(SUBJECTS.flatMap((subject) => subject.topics.map((topic) => [
    studyTopicKey(subject.contentPackId, subject.id, topic.id), { subject, topic },
  ])));
  const savedStudyTopics = study.bookmarks.map((key) => ({ key, ...topicsByKey.get(key) })).filter((item) => item.subject && item.topic);
  const savedNotes = Object.entries(study.notes).map(([key, note]) => ({ key, note, ...topicsByKey.get(key) })).filter((item) => item.subject && item.topic);

  useEffect(() => {
    let live = true;
    store.list().then((result) => {
      if (live) setProjects(result.ok ? { phase: 'ready', items: result.projects } : { phase: 'error', items: [], error: result.error });
    });
    return () => { live = false; };
  }, []);

  const projectCount = projects.phase === 'ready' ? projects.items.length : projects.phase === 'error' ? 'Unavailable' : '…';
  const stats = [
    ['Completed quizzes', history.length],
    ['Recently played games', played.length],
    ['Saved projects', projectCount],
    ['Favourites', favourites.length],
    ['Bookmarked study topics', savedStudyTopics.length],
    ['Personal study notes', savedNotes.length],
  ];

  return (
    <div className="container workspace-page">
      <div className="page-head">
        <span className="eyebrow"><Icon name="FolderKanban" size={16} /> Personal workbench</span>
        <h1>Workspace</h1>
        <p className="lead muted">Your projects and activity, stored privately in this browser.</p>
      </div>

      <section className="section workspace-summary" aria-label="Your local activity">
        <div className="stat-grid">{stats.map(([label, value]) => <div key={label}><b>{value}</b>{label}</div>)}</div>
      </section>

      <section className="section" aria-labelledby="quick-h">
        <div className="section-head"><div><h2 id="quick-h">Your work</h2><p>Return to a project or pick up a recent activity.</p></div></div>
        <div className="workspace-links">
          <QuickLink to="/studio/projects" icon="FolderOpen" title="My projects" text="Open, recover, import, or export saved game projects." />
          <QuickLink to="/explore" icon="Gamepad2" title="Saved and example games" text="Play examples, open games on this device, and manage favourites." />
          <QuickLink to="/learn" icon="BookOpen" title="Learning progress" text="Review completed quizzes and topic progress." />
          <QuickLink to="/profile" icon="User" title="Profile and achievements" text="Manage your local creator name and achievements." />
          <QuickLink to="/settings" icon="Settings2" title="Appearance settings" text="Change theme, accent, background, type, and density." />
        </div>
      </section>

      <section className="section" aria-labelledby="study-h">
        <div className="section-head"><div><h2 id="study-h">Study shelf</h2><p>Bookmarks and personal notes saved only in this browser.</p></div><button type="button" className="btn ghost" disabled={!savedStudyTopics.length && !savedNotes.length} onClick={() => downloadText('workshop-study-backup.json', serializeStudyBackup())}>Export study backup</button></div>
        {savedStudyTopics.length || savedNotes.length ? <div className="workspace-links">
          {savedStudyTopics.map(({ key, subject, topic }) => <Link className="card workspace-link" key={`bookmark-${key}`} to={`/learn/topic/${subject.id}/${topic.id}`}><span className="settings-icon"><Icon name="Bookmark" /></span><span><strong>{topic.name}</strong><small className="muted">{subject.title} · bookmarked starter topic</small></span><Icon name="ArrowRight" size={18} /></Link>)}
          {savedNotes.map(({ key, subject, topic, note }) => <Link className="card workspace-link" key={`note-${key}`} to={`/learn/topic/${subject.id}/${topic.id}`}><span className="settings-icon"><Icon name="NotebookPen" /></span><span><strong>{topic.name} note</strong><small className="muted">{subject.title} · {note.text.length} characters</small></span><Icon name="ArrowRight" size={18} /></Link>)}
        </div> : <div className="empty"><strong>No saved study items yet</strong>Open a topic in Learn to save a bookmark or personal note.</div>}
      </section>

      <section className="section" aria-labelledby="recent-work-h">
        <div className="section-head"><div><h2 id="recent-work-h">Recently used</h2><p>Only real actions recorded in this browser appear here.</p></div></div>
        {recent.length ? <ul className="workspace-recent">{recent.slice(0, 8).map((item) => <li key={item.id}><Link to={item.path}><span>{item.title}</span><span className="badge">{item.zone}</span><Icon name="ArrowRight" size={17} /></Link></li>)}</ul>
          : <div className="empty"><strong>Nothing here yet</strong>Start a quiz, play a game, or open a project and it will appear here.</div>}
      </section>

      <section className="section" aria-labelledby="projects-h">
        <div className="section-head"><div><h2 id="projects-h">Recent projects</h2><p>Saved locally with the Workshop project store.</p></div><Link className="btn ghost" to="/studio/projects">All projects</Link></div>
        {projects.phase === 'loading' && <p className="muted" role="status">Loading projects…</p>}
        {projects.phase === 'error' && <div className="notice warn" role="alert">Projects could not be loaded: {projects.error} <Link to="/studio/projects">Open project recovery</Link>.</div>}
        {projects.phase === 'ready' && (projects.items.length ? <ul className="workspace-recent">{projects.items.slice(0, 5).map((project) => <li key={project.id}><Link to={project.documentType === 'scene' ? `/studio/scene/${project.id}` : `/studio/project/${project.id}`}><span><strong>{project.name}</strong><small className="muted">Edited {when(project.updatedAt)}</small></span><span className="badge">{project.documentType === 'scene' ? 'Scene' : project.template}</span><Icon name="ArrowRight" size={17} /></Link></li>)}</ul>
          : <div className="empty"><strong>No saved projects yet</strong>Choose a Studio template or create a visual scene. <Link to="/studio">Open Studio</Link>.</div>)}
      </section>
    </div>
  );
}
