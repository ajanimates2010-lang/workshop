import { FORMAT_LABEL, formatNumber, answerText } from '../engine.js';

const LETTERS = 'ABCDEF';
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * value: option index or text. locked: practice question already checked.
 * feedback: null | { correct: boolean } shown only once locked.
 */
export default function QuestionView({ q, number, value, onChange, locked, feedback, onEnter, error, idPrefix = 'q' }) {
  const name = `${idPrefix}-${q.id}`;
  return (
    <article className="card question" aria-labelledby={`${name}-text`}>
      <div className="q-meta">
        <span className="badge">{FORMAT_LABEL[q.format]}</span>
        <span className="badge">{q.topic}</span>
        <span className="badge">{cap(q.difficulty)}</span>
        {q.source === 'generated' && <span className="badge">Generated</span>}
      </div>
      <h2 id={`${name}-text`} className="q-text"><span className="q-num">{number}.</span> {q.question}</h2>

      {q.options ? (
        <fieldset className="options" disabled={locked}>
          <legend className="visually-hidden">Choose one answer</legend>
          {q.options.map((opt, i) => {
            const isCorrect = locked && i === q.correctIndex;
            const isWrong = locked && value === i && i !== q.correctIndex;
            return (
              <label key={i} className={`option ${value === i ? 'selected' : ''} ${isCorrect ? 'is-correct' : ''} ${isWrong ? 'is-wrong' : ''}`}>
                <input type="radio" name={name} checked={value === i} onChange={() => onChange(i)} />
                <span className="letter" aria-hidden="true">{LETTERS[i]}</span>
                <span>{opt}</span>
                {isCorrect && <span className="visually-hidden"> (correct answer)</span>}
                {isWrong && <span className="visually-hidden"> (your answer, incorrect)</span>}
              </label>
            );
          })}
        </fieldset>
      ) : (
        <div className="numeric">
          <label htmlFor={`${name}-in`}>Your answer</label>
          <div className="numeric-row">
            <input
              id={`${name}-in`} type="text" inputMode="decimal" autoComplete="off" spellCheck="false"
              value={value ?? ''} disabled={locked} onChange={(e) => onChange(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onEnter?.(); } }}
              aria-describedby={`${name}-hint`} aria-invalid={!!error}
            />
            {q.unit && <span className="unit" aria-label={`unit: ${q.unit}`}>{q.unit}</span>}
          </div>
          <p id={`${name}-hint`} className="muted small">Type a number{q.unit ? ` in ${q.unit}` : ''}. You may use a decimal, a fraction such as 1/6, or 1e3 for 1000. If you include a unit, use the one shown.</p>
        </div>
      )}

      {error && <p className="field-error" role="alert">{error}</p>}

      {locked && feedback && (
        <div className={`feedback ${feedback.correct ? 'good' : 'bad'}`} role="status" aria-live="polite">
          <strong>{feedback.correct ? 'Correct!' : 'Not quite.'}</strong>
          {!feedback.correct && <p>Correct answer: <strong>{answerText(q)}</strong></p>}
          <p>{q.explanation}</p>
        </div>
      )}
    </article>
  );
}

export { formatNumber };
