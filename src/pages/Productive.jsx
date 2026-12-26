import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { BANK, SUBJECTS } from '../quiz/bank/index.js';
import { STARTER_PRACTICE_PACK } from '../learn/content/index.js';
import { getHistory, clearProgress, topicTotals, topicStatus, recentTopics, overallStats, WEAK_MIN_ATTEMPTS, WEAK_BELOW } from '../quiz/progress.js';

const pct = (x) => `${Math.round(x * 100)}%`;
const titleOf = (id) => SUBJECTS.find((s) => s.id === id)?.title || id;
const STATUS_TEXT = { unattempted: 'Not attempted', building: 'Not enough data yet', weak: 'Needs practice', solid: 'Going well' };

function Progress() {
  const [history, setHistory] = useState(getHistory);
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState('');
  const totals = topicTotals(history);
  const stats = overallStats(history);
  const recent = recentTopics(history);
  const weak = [];
  SUBJECTS.forEach((s) => s.topics.forEach((t) => { const st = topicStatus(totals, s.id, t.name); if (st.status === 'weak') weak.push({ subject: s.id, topic: t.name, ...st }); }));

  const reset = () => { const ok = clearProgress(); setHistory(getHistory()); setConfirm(false); setMsg(ok ? 'Progress cleared.' : 'Could not clear progress (browser storage unavailable).'); };

  if (history.length === 0) {
    return <div className="empty"><strong>No quizzes completed yet</strong>Finish a quiz and your scores, recent topics and weak topics will appear here. Everything stays on this device.{msg && <><br />{msg}</>}</div>;
  }
  return (
    <>
      <dl className="hud big" aria-label="Progress summary">
        <div><dt>Quizzes completed</dt><dd>{stats.quizzes}</dd></div>
        <div><dt>Questions answered</dt><dd>{stats.answered}</dd></div>
        <div><dt>Overall accuracy</dt><dd>{stats.accuracy == null ? '—' : pct(stats.accuracy)}</dd></div>
      </dl>

      <div className="two-col">
        <div className="card">
          <h3>Recently practised</h3>
          <ul className="plain">{recent.map((r) => <li key={r.subject + r.topic}>{r.topic} <span className="muted">({titleOf(r.subject)})</span></li>)}</ul>
        </div>
        <div className="card">
          <h3>Needs practice</h3>
          {weak.length === 0
            ? <p className="muted">No topics flagged. A topic is flagged only after you have answered at least {WEAK_MIN_ATTEMPTS} of its questions with under {Math.round(WEAK_BELOW * 100)}% correct. Topics you have not tried are never flagged.</p>
            : <ul className="plain">{weak.map((w) => <li key={w.subject + w.topic}><strong>{w.topic}</strong> <span className="muted">({titleOf(w.subject)}): {w.correct} of {w.attempted} correct</span> <Link to={`/learn/quiz?subject=${w.subject}`}>Practise</Link></li>)}</ul>}
        </div>
      </div>

      <h3>All topics</h3>
      <div className="table-scroll"><table className="scores-table">
        <thead><tr><th scope="col">Subject</th><th scope="col">Topic</th><th scope="col">Status</th><th scope="col">Correct / answered</th></tr></thead>
        <tbody>{SUBJECTS.flatMap((s) => s.topics.map((t) => { const st = topicStatus(totals, s.id, t.name); return (
          <tr key={s.id + t.name} className={`st-${st.status}`}><th scope="row">{s.title}</th><td>{t.name}</td><td>{STATUS_TEXT[st.status]}</td><td>{st.attempted ? `${st.correct} / ${st.attempted}` : '—'}</td></tr>); }))}</tbody>
      </table></div>

      <h3>Recent quizzes</h3>
      <div className="table-scroll"><table className="scores-table">
        <thead><tr><th scope="col">Date</th><th scope="col">Subject</th><th scope="col">Mode</th><th scope="col">Score</th><th scope="col">Accuracy</th></tr></thead>
        <tbody>{history.slice(0, 8).map((a) => (
          <tr key={a.id}><th scope="row">{new Date(a.date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</th><td>{titleOf(a.subject)}</td><td>{a.mode === 'challenge' ? 'Challenge' : 'Practice'}{a.retry ? ' (retry)' : ''}</td><td>{a.correct} / {a.total}</td><td>{a.answered ? pct(a.correct / a.answered) : '—'}</td></tr>))}</tbody>
      </table></div>

      <div className="reset-row">
        {!confirm
          ? <button type="button" className="btn ghost" onClick={() => setConfirm(true)}>Clear my progress…</button>
          : <div className="notice warn" role="alertdialog" aria-label="Clear progress?"><p><strong>Delete all saved quiz results on this device?</strong> This cannot be undone.</p>
            <div className="overlay-actions"><button type="button" className="btn" onClick={reset}>Yes, clear progress</button><button type="button" className="btn ghost" onClick={() => setConfirm(false)}>Cancel</button></div></div>}
        {msg && <span className="muted small" role="status">{msg}</span>}
      </div>
    </>
  );
}

export default function Productive() {
  return (
    <div className="container productive" style={{ '--accent': 'var(--productive)' }}>
      <div className="page-head">
        <div className="zone-hero">
          <h1>Learn</h1>
          <p className="lead muted">Practice Physics, Chemistry, Mathematics, and Biology with the local quiz and worksheet tools available today.</p>
        </div>
      </div>

      <section className="section" aria-labelledby="start-h">
        <div className="section-head"><h2 id="start-h">Get started</h2></div>
        <div className="grid zones">
          <Link className="card zone-card zone-learn" to="/learn/quiz?mode=practice"><span className="zone-icon"><Icon name="GraduationCap" size={26} /></span><h3>Practice quiz</h3><p className="muted">Instant feedback and explanations after every answer, then review your mistakes.</p><span className="go">Build a quiz <Icon name="ArrowRight" size={18} /></span></Link>
          <Link className="card zone-card zone-learn" to="/learn/quiz?mode=challenge"><span className="zone-icon"><Icon name="Clock" size={26} /></span><h3>Timed challenge</h3><p className="muted">Beat the countdown. Score, accuracy and a full answer review at the end.</p><span className="go">Start a challenge <Icon name="ArrowRight" size={18} /></span></Link>
          <Link className="card zone-card zone-learn" to="/learn/worksheets"><span className="zone-icon"><Icon name="Printer" size={26} /></span><h3>Teacher worksheets</h3><p className="muted">Printable worksheets with a separate answer key. Save as PDF from the print window.</p><span className="go">Make a worksheet <Icon name="ArrowRight" size={18} /></span></Link>
        </div>
      </section>

      <section className="section" aria-labelledby="bank-h">
        <div className="section-head"><div><h2 id="bank-h">Question bank</h2><p>{STARTER_PRACTICE_PACK.title}: {STARTER_PRACTICE_PACK.curriculum.label.toLowerCase()}. Quiz and worksheet builders also generate questions from local templates.</p></div></div>
        <div className="grid zones">
          {SUBJECTS.map((s) => {
            const qs = BANK.filter((q) => q.subject === s.id);
            const d = (x) => qs.filter((q) => q.difficulty === x).length;
            return (
              <article key={s.id} className="card">
                <h3>{s.title}</h3>
                <p><strong>{qs.length} starter questions</strong> <span className="muted">· {d('easy')} easy · {d('medium')} medium · {d('hard')} hard</span></p>
                <ul className="plain small">{s.topics.map((t) => <li key={t.name}><Link to={`/learn/topic/${s.id}/${t.id}`}>{t.name}</Link> <span className="muted">({qs.filter((q) => q.topic === t.name).length})</span></li>)}</ul>
                <Link className="btn ghost" to={`/learn/quiz?subject=${s.id}`}>Practise {s.title}</Link>
              </article>
            );
          })}
        </div>
        <p className="notice"><strong>Starter practice, not official curriculum coverage.</strong> {STARTER_PRACTICE_PACK.reviewNote} The topic lists are not official chapter lists. Add board and class alignment only after the curriculum and each resource have been verified.</p>
      </section>

      <section className="section" aria-labelledby="prog-h">
        <div className="section-head"><div><h2 id="prog-h">My progress</h2><p>Saved only in this browser.</p></div></div>
        <Progress />
      </section>
    </div>
  );
}
