import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import SettingsForm, { SettingsPreview } from '../quiz/ui/SettingsForm.jsx';
import QuizRunner from '../quiz/ui/QuizRunner.jsx';
import QuizSummary from '../quiz/ui/QuizSummary.jsx';
import { useSettings } from '../quiz/ui/useSettings.js';
import { SUBJECTS, getSubject } from '../quiz/bank/index.js';
import { buildQuiz, prepareQuestion, challengeSeconds, fmtClock } from '../quiz/engine.js';
import { seededRandom } from '../quiz/generator.js';
import { recordAttempt } from '../quiz/progress.js';
import { award } from '../storage/achievements.js';
import { trackRecent } from '../storage/recent.js';

const PER_Q = [30, 45, 60, 90, 120];
let runCounter = 0;

export default function QuizPage() {
  const [params] = useSearchParams();
  const initialSubject = SUBJECTS.some((x) => x.id === params.get('subject')) ? params.get('subject') : 'physics';
  const requestedTopic = params.get('topic');
  const selectedTopic = getSubject(initialSubject).topics.some((topic) => topic.name === requestedTopic) ? requestedTopic : null;
  const s = useSettings({ subject: initialSubject, ...(selectedTopic ? { topics: [selectedTopic] } : {}) });
  const [mode, setMode] = useState(params.get('mode') === 'challenge' ? 'challenge' : 'practice');
  const [perQ, setPerQ] = useState(60);
  const [phase, setPhase] = useState('setup');
  const [quiz, setQuiz] = useState(null);
  const [result, setResult] = useState(null);
  const [saved, setSaved] = useState(null);

  const start = () => {
    const b = buildQuiz(s.pool, s.settings, seededRandom(s.seed));
    if (!b.questions.length) return;
    setQuiz({ mode, questions: b.questions, settings: s.settings, limitSec: challengeSeconds(b.questions.length, perQ), runId: ++runCounter });
    setPhase('run');
  };
  const retry = (indices) => {
    const qs = indices.map((i) => {
      const q = result.questions[i];
      return prepareQuestion(q.options ? { ...q, answer: q.correctIndex } : q);
    });
    setQuiz({ mode: 'practice', questions: qs, settings: { ...result.settings, count: qs.length }, limitSec: 0, runId: ++runCounter, retry: true });
    setResult(null); setSaved(null); setPhase('run');
  };
  const onFinish = (r) => {
    const { summary: sm, settings } = r;
    const ok = recordAttempt({
      date: new Date().toISOString(), mode: r.mode, subject: settings.subject, topics: settings.topics, difficulty: settings.difficulty,
      total: sm.total, answered: sm.answered, correct: sm.correct, seconds: r.seconds, perTopic: sm.perTopic, retry: !!r.retry,
    });
    if (ok) award('first-quiz');
    trackRecent({ id: `quiz:${settings.subject}`, title: `${getSubject(settings.subject).title} quiz`, zone: 'Learn', path: `/learn/quiz?subject=${settings.subject}`, kind: 'tool' });
    setSaved(ok); setResult(r); setPhase('summary');
  };
  const reset = () => { setPhase('setup'); setQuiz(null); setResult(null); setSaved(null); s.refresh(); };

  const canStart = s.available > 0 && !s.countError && s.settings.topics.length > 0 && s.settings.formats.length > 0;
  const n = Math.min(s.settings.count, s.available);

  return (
    <div className="container productive" style={{ '--accent': 'var(--productive)' }}>
      {phase === 'setup' && (
        <>
          <div className="page-head">
            <Link to="/learn" className="back-link">← Learn</Link>
            <h1>Quiz builder</h1>
            <p className="lead muted">Generate fresh practice questions locally, choose your settings, then start.</p>
          </div>
          <fieldset className="card fieldset mode-pick">
            <legend>Mode</legend>
            <label className="check"><input type="radio" name="mode" checked={mode === 'practice'} onChange={() => setMode('practice')} />
              <span><strong>Practice</strong><small className="muted"> Check each answer right away and read the explanation. No time limit.</small></span></label>
            <label className="check"><input type="radio" name="mode" checked={mode === 'challenge'} onChange={() => setMode('challenge')} />
              <span><strong>Challenge</strong><small className="muted"> Countdown timer, no feedback until the end. Score and review at the finish.</small></span></label>
            {mode === 'challenge' && (
              <div className="form-row" style={{ maxWidth: 260, marginTop: '.75rem' }}>
                <label htmlFor="perq">Time per question</label>
                <select id="perq" value={perQ} onChange={(e) => setPerQ(Number(e.target.value))}>{PER_Q.map((x) => <option key={x} value={x}>{x} seconds</option>)}</select>
              </div>
            )}
          </fieldset>
          <div className="builder-grid">
            <SettingsForm s={s} />
            <SettingsPreview s={s} extra={<>
              <div><dt>Mode</dt><dd>{mode === 'challenge' ? 'Challenge (timed)' : 'Practice'}</dd></div>
              {mode === 'challenge' && canStart && <div><dt>Time limit</dt><dd>{fmtClock(challengeSeconds(n, perQ))}</dd></div>}
            </>} />
          </div>
          <div className="start-row">
            <button type="button" className="btn big" disabled={!canStart} onClick={start}>
              {canStart ? `Start ${mode === 'challenge' ? 'challenge' : 'practice'} with ${n} question${n === 1 ? '' : 's'}` : 'Fix the settings to start'}
            </button>
            {canStart && s.available < s.settings.count && <span className="muted small">Starts with the {s.available} available, not {s.settings.count}.</span>}
          </div>
        </>
      )}
      {phase === 'run' && <QuizRunner key={quiz.runId} quiz={quiz} onFinish={onFinish} onExit={reset} />}
      {phase === 'summary' && <QuizSummary result={result} saved={saved} onRetry={retry} onNew={reset} />}
    </div>
  );
}
