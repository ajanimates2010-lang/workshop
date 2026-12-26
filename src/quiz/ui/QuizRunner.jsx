import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import QuestionView from './QuestionView.jsx';
import { gradeAnswer, isAnswered, parseNumber, summarize, fmtClock } from '../engine.js';

const statusOf = (q, i, mode, resp, checked) => {
  if (mode === 'practice') {
    if (checked[i]) return gradeAnswer(q, resp[i]) ? 'correct' : 'incorrect';
    return isAnswered(q, resp[i]) ? 'selected' : 'blank';
  }
  return isAnswered(q, resp[i]) ? 'selected' : 'blank';
};
const STATUS_LABEL = { correct: 'answered correctly', incorrect: 'answered incorrectly', selected: 'answer selected', blank: 'not answered' };

export default function QuizRunner({ quiz, onFinish, onExit }) {
  const { mode, questions, limitSec } = quiz;
  const challenge = mode === 'challenge';
  const n = questions.length;
  const [idx, setIdx] = useState(0);
  const [resp, setResp] = useState(() => Array(n).fill(undefined));
  const [checked, setChecked] = useState(() => Array(n).fill(false));
  const [marked, setMarked] = useState(() => Array(n).fill(false));
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const start = useRef(Date.now());
  const done = useRef(false);
  const q = questions[idx];

  const elapsed = Math.max(0, Math.floor((now - start.current) / 1000));
  const remaining = challenge ? Math.max(0, limitSec - elapsed) : null;

  const finish = (timedOut = false) => {
    if (done.current) return;
    done.current = true;
    const t = Math.floor((Date.now() - start.current) / 1000);
    const seconds = challenge ? Math.min(t, limitSec) : t;
    // Practice: an answer only counts once it has been checked.
    const finalResp = resp.map((r, i) => (challenge || checked[i] ? r : undefined));
    onFinish({ ...quiz, responses: finalResp, summary: summarize(questions, finalResp), seconds, remainingSec: challenge ? Math.max(0, limitSec - seconds) : 0, timedOut, marked: marked.filter(Boolean).length });
  };

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), challenge ? 250 : 1000);
    return () => clearInterval(id);
  }, [challenge]);
  useEffect(() => { if (challenge && remaining === 0) finish(true); }); // eslint-disable-line react-hooks/exhaustive-deps

  // Warn before the page is closed or refreshed mid-quiz (progress is not saved until the quiz is finished).
  useEffect(() => {
    const f = (e) => { if (!done.current) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', f);
    return () => window.removeEventListener('beforeunload', f);
  }, []);

  const setAnswer = (v) => { setError(''); setResp((r) => r.map((x, i) => (i === idx ? v : x))); };
  const go = (i) => { setError(''); setConfirming(false); setIdx(Math.max(0, Math.min(n - 1, i))); };

  const check = () => {
    if (checked[idx]) return;
    if (!isAnswered(q, resp[idx])) { setError(q.options ? 'Choose an answer first.' : 'Type an answer first.'); return; }
    if (!q.options && !Number.isFinite(parseNumber(resp[idx]))) { setError('Enter a number, for example 12.5 or 1/6.'); return; }
    setChecked((c) => c.map((x, i) => (i === idx ? true : x)));
  };

  const unanswered = useMemo(() => questions.filter((qq, i) => !(challenge ? isAnswered(qq, resp[i]) : checked[i])).length, [questions, resp, checked, challenge]);
  const markedCount = marked.filter(Boolean).length;
  const answeredCount = n - unanswered;
  const locked = !challenge && checked[idx];
  const feedback = locked ? { correct: !!gradeAnswer(q, resp[idx]) } : null;

  const requestFinish = () => { if (unanswered > 0 || markedCount > 0) setConfirming(true); else finish(false); };

  return (
    <div className="runner">
      <div className="runner-bar">
        <div>
          <span className="badge">{challenge ? 'Challenge' : 'Practice'}</span>
          <strong className="progress-text"> Question {idx + 1} of {n}</strong>
        </div>
        <div className="timer-box">
          {challenge ? (
            <span className={`timer ${remaining <= 30 ? 'low' : ''}`} role="timer" aria-label={`Time remaining ${fmtClock(remaining)}`}><Icon name="Clock" size={18} /> {fmtClock(remaining)} left</span>
          ) : (
            <span className="timer" aria-label={`Time elapsed ${fmtClock(elapsed)}`}><Icon name="Clock" size={18} /> {fmtClock(elapsed)}</span>
          )}
        </div>
      </div>
      <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={n} aria-valuenow={answeredCount} aria-label="Questions answered">
        <div className="progress-fill" style={{ width: `${(answeredCount / n) * 100}%` }} />
      </div>
      <p className="muted small" aria-live="polite">{answeredCount} of {n} answered{markedCount ? ` · ${markedCount} marked for review` : ''}{challenge && remaining <= 60 && remaining > 0 ? ' · Less than a minute left' : ''}</p>

      <nav aria-label="Question navigation" className="qnav">
        {questions.map((qq, i) => {
          const st = statusOf(qq, i, mode, resp, checked);
          return (
            <button key={qq.id} type="button" className={`qnav-btn ${st} ${i === idx ? 'current' : ''} ${marked[i] ? 'marked' : ''}`}
              aria-current={i === idx ? 'step' : undefined}
              aria-label={`Question ${i + 1}, ${STATUS_LABEL[st]}${marked[i] ? ', marked for review' : ''}`}
              onClick={() => go(i)}>{i + 1}{marked[i] && <span aria-hidden="true" className="flagdot">⚑</span>}</button>
          );
        })}
      </nav>

      <QuestionView key={q.id} q={q} number={idx + 1} idPrefix={`r${quiz.runId}`} value={resp[idx]} onChange={setAnswer} locked={locked} feedback={feedback} error={error}
        onEnter={challenge ? () => go(idx + 1) : check} />

      <div className="runner-actions">
        <button type="button" className="btn ghost" onClick={() => go(idx - 1)} disabled={idx === 0}>Previous</button>
        {!challenge && <button type="button" className="btn" onClick={check} disabled={checked[idx]}>Check answer</button>}
        <button type="button" className="btn ghost" aria-pressed={marked[idx]} onClick={() => setMarked((m) => m.map((x, i) => (i === idx ? !x : x)))}>
          <Icon name="Flag" size={18} /> {marked[idx] ? 'Marked for review' : 'Mark for review'}
        </button>
        <button type="button" className="btn ghost" onClick={() => go(idx + 1)} disabled={idx === n - 1}>Next</button>
        <button type="button" className="btn finish" onClick={requestFinish}>Finish quiz</button>
      </div>

      {confirming && (
        <div className="notice warn" role="alertdialog" aria-label="Finish quiz?">
          <p><strong>Finish now?</strong> {unanswered > 0 ? `${unanswered} question${unanswered === 1 ? ' is' : 's are'} ${challenge ? 'unanswered' : 'not checked'}.` : ''} {markedCount > 0 ? `${markedCount} marked for review.` : ''}</p>
          <div className="overlay-actions">
            <button type="button" className="btn" onClick={() => finish(false)}>Finish and see results</button>
            <button type="button" className="btn ghost" onClick={() => setConfirming(false)}>Keep going</button>
          </div>
        </div>
      )}
      <p className="muted small"><button type="button" className="linklike" onClick={onExit}>Quit without saving</button></p>
    </div>
  );
}
