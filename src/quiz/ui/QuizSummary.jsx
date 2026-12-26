import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getSubject } from '../bank/index.js';
import { answerText, responseText, challengeScore, fmtClock } from '../engine.js';

const pct = (x) => `${Math.round(x * 100)}%`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export default function QuizSummary({ result, saved, onRetry, onNew }) {
  const { summary: s, questions, responses, mode, seconds, remainingSec, timedOut, settings } = result;
  const missed = questions.map((q, i) => i).filter((i) => s.flags[i] !== true);
  const wrong = questions.map((q, i) => i).filter((i) => s.flags[i] === false);
  const [view, setView] = useState(missed.length ? 'mistakes' : 'all');
  const shown = (view === 'mistakes' ? missed : questions.map((q, i) => i));
  const subject = getSubject(settings.subject);
  const pts = mode === 'challenge' ? challengeScore({ correct: s.correct, remainingSec }) : null;

  return (
    <div className="summary">
      <h1>{mode === 'challenge' ? 'Challenge complete' : 'Practice complete'}</h1>
      <p className="muted">{subject.title}{timedOut ? ' · time ran out' : ''}</p>

      <dl className="hud big" aria-label="Results">
        <div><dt>Score</dt><dd>{s.correct} / {s.total}</dd></div>
        <div><dt>Accuracy</dt><dd>{s.answered ? pct(s.accuracy) : '—'}</dd></div>
        <div><dt>{mode === 'challenge' ? 'Time used' : 'Elapsed'}</dt><dd>{fmtClock(seconds)}</dd></div>
        {pts && <div><dt>Points</dt><dd>{pts.total}</dd></div>}
      </dl>
      <p className="muted small">Score = correct ÷ total questions. Accuracy = correct ÷ questions you answered ({s.answered} answered, {s.unanswered} unanswered).
        {pts && ` Points = ${pts.base} (10 per correct answer) + ${pts.bonus} time bonus (1 per 10 full seconds left).`}</p>

      {saved === true && <div className="notice ok" role="status">Result saved on this device.</div>}
      {saved === false && <div className="notice warn" role="status">Your browser would not let me save this result, so it will not appear in your progress.</div>}

      <div className="summary-actions">
        {missed.length > 0 && <button type="button" className="btn" onClick={() => onRetry(missed)}>Retry the {missed.length} I missed</button>}
        <button type="button" className="btn ghost" onClick={onNew}>New quiz</button>
        <Link className="btn ghost" to="/learn">Back to Learn</Link>
      </div>

      {Object.keys(s.perTopic).length > 0 && (
        <section aria-labelledby="bt-h">
          <h2 id="bt-h">By topic</h2>
          <div className="table-scroll"><table className="scores-table">
            <thead><tr><th scope="col">Topic</th><th scope="col">Correct</th><th scope="col">Answered</th></tr></thead>
            <tbody>{Object.entries(s.perTopic).map(([t, v]) => <tr key={t}><th scope="row">{t}</th><td>{v.correct}</td><td>{v.attempted}</td></tr>)}</tbody>
          </table></div>
        </section>
      )}

      <section aria-labelledby="rev-h">
        <div className="section-head">
          <h2 id="rev-h">Answer review</h2>
          <div className="chips" role="group" aria-label="Review filter">
            <button type="button" className="chip" aria-pressed={view === 'mistakes'} onClick={() => setView('mistakes')}>Mistakes only ({missed.length})</button>
            <button type="button" className="chip" aria-pressed={view === 'all'} onClick={() => setView('all')}>All questions ({questions.length})</button>
          </div>
        </div>
        {shown.length === 0 && <div className="empty"><strong>No mistakes</strong>Every question was answered correctly.</div>}
        <ol className="review">
          {shown.map((i) => {
            const q = questions[i], f = s.flags[i];
            return (
              <li key={q.id} value={i + 1} className={`review-item ${f === true ? 'good' : f === false ? 'bad' : 'skip'}`}>
                <div className="q-meta"><span className="badge">{f === true ? 'Correct' : f === false ? 'Incorrect' : 'Unanswered'}</span><span className="badge">{q.topic}</span><span className="badge">{cap(q.difficulty)}</span></div>
                <p className="q-text">{q.question}</p>
                <p><span className="muted">Your answer:</span> {responseText(q, responses[i])}</p>
                {f !== true && <p><span className="muted">Correct answer:</span> <strong>{answerText(q)}</strong></p>}
                <p className="explain">{q.explanation}</p>
              </li>
            );
          })}
        </ol>
      </section>
      {wrong.length === 0 && missed.length > 0 && <p className="muted small">Retry includes unanswered questions.</p>}
    </div>
  );
}
