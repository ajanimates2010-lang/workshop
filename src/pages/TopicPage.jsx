import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { BANK, getSubject } from '../quiz/bank/index.js';
import { getHistory, topicStatus, topicTotals } from '../quiz/progress.js';
import { getStudyNote, isBookmarked, saveStudyNote, studyTopicKey, toggleBookmark } from '../storage/study.js';

const STATUS = { unattempted: 'Not attempted', building: 'Building history', weak: 'Needs practice', solid: 'Going well' };

export default function TopicPage() {
  const { subjectId, topicId } = useParams();
  const subject = getSubject(subjectId);
  const topic = subject?.topics.find((item) => item.id === topicId);
  const key = studyTopicKey(subject?.contentPackId || 'starter-practice', subject?.id || subjectId || 'unknown', topic?.id || topicId || 'unknown');
  const [bookmarked, setBookmarked] = useState(() => isBookmarked(key));
  const [note, setNote] = useState(() => getStudyNote(key));
  const [hasSavedNote, setHasSavedNote] = useState(() => !!getStudyNote(key));
  const [status, setStatus] = useState('');
  useEffect(() => {
    setBookmarked(isBookmarked(key));
    setNote(getStudyNote(key));
    setHasSavedNote(!!getStudyNote(key));
    setStatus('');
  }, [key]);
  if (!subject || !topic) return <Navigate to="/learn" replace />;

  const questions = BANK.filter((question) => (question.catalogSubjectId ?? question.subject) === subject.id && question.topic === topic.name);
  const progress = topicStatus(topicTotals(getHistory()), subject.id, topic.name);
  const resources = [
    ...(topic.resources || []),
    ...subject.chapters.filter((chapter) => chapter.topicIds.includes(topic.id)).flatMap((chapter) => chapter.resources),
  ];
  const practiceUrl = `/learn/quiz?subject=${encodeURIComponent(subject.id)}&topic=${encodeURIComponent(topic.name)}`;

  const bookmark = () => {
    const result = toggleBookmark(key);
    if (!result.saved) { setStatus('Your browser blocked saving this bookmark.'); return; }
    setBookmarked(result.on);
    setStatus(result.on ? 'Topic bookmarked on this device.' : 'Bookmark removed.');
  };
  const saveNote = () => {
    const result = saveStudyNote(key, note);
    if (!result.saved) {
      setStatus(result.reason === 'too-long' ? `Notes can be up to ${result.max} characters.` : result.reason === 'limit' ? 'The local notes limit has been reached. Remove an older note first.' : 'Your browser blocked saving this note.');
      return;
    }
    setNote(result.empty ? '' : note.trim());
    setHasSavedNote(!result.empty);
    setStatus(result.empty ? 'Personal note removed from this device.' : 'Personal note saved on this device.');
  };

  return (
    <div className="container topic-page">
      <div className="page-head">
        <Link to="/learn" className="back-link">← Learn</Link>
        <span className="eyebrow"><Icon name="BookOpen" size={16} /> {subject.title} · starter topic</span>
        <h1>{topic.name}</h1>
        <p className="lead muted">{topic.description}</p>
      </div>

      <div className="topic-grid">
        <section className="card topic-card" aria-labelledby="practice-h">
          <h2 id="practice-h">Practice this topic</h2>
          <p className="muted">{questions.length} questions in the local starter bank. Your completed quiz history stays in this browser.</p>
          <div className="topic-stats">
            <span><strong>{questions.length}</strong> available questions</span>
            <span><strong>{progress.attempted}</strong> answered so far</span>
            <span><strong>{STATUS[progress.status]}</strong> personal progress</span>
          </div>
          <div className="dev-actions">
            <Link className="btn" to={practiceUrl}><Icon name="GraduationCap" size={18} /> Practice topic</Link>
            <Link className="btn ghost" to={`${practiceUrl}&mode=challenge`}><Icon name="Clock" size={18} /> Timed challenge</Link>
            <button type="button" className="btn ghost" aria-pressed={bookmarked} onClick={bookmark}><Icon name="Bookmark" size={18} fill={bookmarked ? 'currentColor' : 'none'} /> {bookmarked ? 'Bookmarked' : 'Bookmark topic'}</button>
          </div>
        </section>

        <section className="card topic-card" aria-labelledby="resources-h">
          <h2 id="resources-h">Study resources</h2>
          {resources.length ? <div className="topic-resources">{resources.map((resource) => <article key={resource.id}><div><strong>{resource.title}</strong><span className="badge">{resource.reviewStatus}</span></div>{resource.body && <p>{resource.body}</p>}{resource.href && <a href={resource.href} target="_blank" rel="noreferrer">Open resource</a>}</article>)}</div>
            : <div className="empty"><strong>No reviewed notes or formula sheets are available yet</strong>This topic has a starter question set only. No board or class syllabus is claimed for it.</div>}
          <p className="small muted">Content status: {subject.reviewStatus}. {subject.reviewNote}</p>
        </section>
      </div>

      <section className="section" aria-labelledby="notes-h">
        <div className="card study-note-card">
          <div className="section-head"><div><h2 id="notes-h">My notes</h2><p>Your private note is stored only in this browser and can be removed here.</p></div></div>
          <label htmlFor="topic-note">Personal study note</label>
          <textarea id="topic-note" value={note} maxLength={4000} rows={7} onChange={(event) => setNote(event.target.value)} placeholder={`Write your own notes about ${topic.name}…`} />
          <div className="study-note-actions"><span className="muted small">{note.length} / 4000 characters</span><button type="button" className="btn" disabled={!note.trim() && !hasSavedNote} onClick={saveNote}>{note.trim() ? 'Save note' : hasSavedNote ? 'Remove saved note' : 'Save note'}</button></div>
          {status && <p className="muted small" role="status">{status}</p>}
        </div>
      </section>
    </div>
  );
}
