import { answerText } from '../engine.js';

const LETTERS = 'ABCDEF';
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Both sheets are always in the DOM so print can choose which to show; `active` only controls what the screen shows. */
export default function Worksheet({ sheet, active }) {
  const { title, note, subjectTitle, questions } = sheet;
  return (
    <>
      <section id="sheet-worksheet" className={`sheet sheet-worksheet ${active === 'worksheet' ? '' : 'screen-hidden'}`} aria-label="Worksheet preview">
        <header className="sheet-head">
          <h2>{title}</h2>
          <p className="sheet-sub">{subjectTitle}{note ? ` · ${note}` : ''} · {questions.length} question{questions.length === 1 ? '' : 's'}</p>
          <div className="sheet-fields"><span>Name: ____________________________</span><span>Date: ______________</span></div>
        </header>
        <ol className="sheet-list">
          {questions.map((q) => (
            <li key={q.id} className="sheet-q">
              <p className="sheet-qtext">{q.question}</p>
              {q.options ? (
                <ol className="sheet-opts" type="A">
                  {q.options.map((o, i) => <li key={i} value={i + 1}><span className="opt-letter">({LETTERS[i]})</span> {o}</li>)}
                </ol>
              ) : (
                <p className="sheet-ans">Answer: ______________________ {q.unit && <span>({q.unit})</span>}</p>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section id="sheet-key" className={`sheet sheet-key ${active === 'key' ? '' : 'screen-hidden'}`} aria-label="Answer key preview">
        <header className="sheet-head">
          <h2>Answer key: {title}</h2>
          <p className="sheet-sub">{subjectTitle} · Teacher copy</p>
        </header>
        <ol className="sheet-list key-list">
          {questions.map((q, i) => (
            <li key={q.id} className="sheet-q">
              <p className="key-answer"><strong>{q.options ? `(${LETTERS[q.correctIndex]}) ` : ''}{answerText(q)}</strong></p>
              <p className="key-meta">{q.topic} · {cap(q.difficulty)}</p>
              <p className="key-expl">{q.explanation}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
