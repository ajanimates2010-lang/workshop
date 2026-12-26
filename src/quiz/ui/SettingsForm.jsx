import { SUBJECTS, getSubject } from '../bank/index.js';
import { FORMATS, FORMAT_LABEL, DIFFICULTY_CHOICES } from '../engine.js';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function toggle(list, item) { return list.includes(item) ? list.filter((x) => x !== item) : [...list, item]; }

export default function SettingsForm({ s }) {
  const { settings } = s;
  const subject = getSubject(settings.subject);
  const allTopics = subject.topics.map((t) => t.name);

  return (
    <form className="settings-grid" onSubmit={(e) => e.preventDefault()} aria-label="Quiz settings">
      <div className="form-row">
        <label htmlFor="subject">Subject</label>
        <select id="subject" value={settings.subject} onChange={(e) => s.setSubject(e.target.value)}>
          {SUBJECTS.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
        </select>
      </div>

      <div className="form-row">
        <label htmlFor="difficulty">Difficulty</label>
        <select id="difficulty" value={settings.difficulty} onChange={(e) => s.update({ difficulty: e.target.value })}>
          {DIFFICULTY_CHOICES.map((d) => <option key={d} value={d}>{d === 'mixed' ? 'Mixed (all levels)' : cap(d)}</option>)}
        </select>
      </div>

      <div className="form-row">
        <label htmlFor="count">Number of questions</label>
        <input id="count" type="text" inputMode="numeric" value={s.countText} onChange={(e) => s.setCountText(e.target.value)}
          aria-invalid={!!s.countError} aria-describedby={s.countError ? 'count-err' : undefined} />
        {s.countError && <p id="count-err" className="field-error" role="alert">{s.countError}</p>}
      </div>

      <div className="form-row span2">
        <label htmlFor="question-source">Question source</label>
        <select id="question-source" value={settings.source || 'mixed'} onChange={(e) => s.update({ source: e.target.value })}>
          <option value="mixed">Generated + starter bank</option>
          <option value="generated">Generated questions only</option>
          <option value="bank">Starter bank only</option>
        </select>
        <small className="muted">Generated questions use local subject templates and calculated answers. Available variety depends on the topic and difficulty.</small>
      </div>
      {settings.source !== 'bank' && <div className="form-row span2">
        <label htmlFor="generation-seed">Generation seed</label>
        <div className="dev-search-row">
          <input id="generation-seed" type="number" min="0" max="999999999" value={s.seed} onChange={(e) => {
            const value = Number(e.target.value);
            if (Number.isInteger(value) && value >= 0 && value < 1000000000) s.setSeed(value);
          }} />
          <button type="button" className="btn ghost" onClick={s.refresh}>Fresh questions</button>
        </div>
        <small className="muted">Change the seed for a different set. Reuse the same seed and settings to reproduce a quiz or worksheet.</small>
      </div>}

      <fieldset className="form-row fieldset">
        <legend>Question formats</legend>
        {FORMATS.map((f) => (
          <label key={f} className="check">
            <input type="checkbox" checked={settings.formats.includes(f)} onChange={() => s.update({ formats: toggle(settings.formats, f) })} /> {FORMAT_LABEL[f]}
          </label>
        ))}
      </fieldset>

      <fieldset className="form-row fieldset span2">
        <legend>Topics</legend>
        <div className="topic-actions">
          <button type="button" className="chip" onClick={() => s.update({ topics: allTopics })}>Select all</button>
          <button type="button" className="chip" onClick={() => s.update({ topics: [] })}>Clear</button>
        </div>
        <div className="topic-list">
          {subject.topics.map((t) => (
            <label key={t.name} className="check">
              <input type="checkbox" checked={settings.topics.includes(t.name)} onChange={() => s.update({ topics: toggle(settings.topics, t.name) })} />
              <span><strong>{t.name}</strong><small className="muted"> {t.description}</small></span>
            </label>
          ))}
        </div>
      </fieldset>
    </form>
  );
}

export function SettingsPreview({ s, extra }) {
  const { settings, available } = s;
  const subject = getSubject(settings.subject);
  const requested = settings.count;
  const nothingSelected = settings.topics.length === 0 || settings.formats.length === 0;
  const short = available < requested;

  return (
    <aside className="card preview" aria-labelledby="preview-h">
      <h2 id="preview-h">Settings preview</h2>
      <dl className="preview-list">
        <div><dt>Subject</dt><dd>{subject.title}</dd></div>
        <div><dt>Topics</dt><dd>{settings.topics.length} of {subject.topics.length} selected{settings.topics.length > 0 && settings.topics.length < subject.topics.length ? `: ${settings.topics.join(', ')}` : ''}</dd></div>
        <div><dt>Difficulty</dt><dd>{settings.difficulty === 'mixed' ? 'Mixed' : cap(settings.difficulty)}</dd></div>
        <div><dt>Formats</dt><dd>{settings.formats.length ? settings.formats.map((f) => FORMAT_LABEL[f]).join(', ') : 'None selected'}</dd></div>
        {extra}
        <div><dt>Questions requested</dt><dd>{s.countError ? '—' : requested}</dd></div>
        <div><dt>Matching questions</dt><dd>{available}</dd></div>
      </dl>

      <div role="status" aria-live="polite">
        {nothingSelected && <div className="notice warn">Select at least one topic and one format.</div>}
        {!nothingSelected && !s.countError && available === 0 && <div className="notice warn">No questions match these settings.</div>}
        {!nothingSelected && !s.countError && available > 0 && short && (
          <div className="notice warn">Only {available} distinct question{available === 1 ? '' : 's'} match, but you asked for {requested}. Broaden the filters or change the question source.</div>
        )}
      </div>

      {!nothingSelected && !s.countError && short && (
        <div className="alts">
          {available > 0 && <button type="button" className="btn ghost" onClick={() => s.setCount(available)}>Use the {available} available</button>}
          {s.alternatives.length > 0 && <p className="muted small">Closest alternatives:</p>}
          {s.alternatives.map((a, i) => (
            <button key={a.id} type="button" className="btn ghost" onClick={() => s.apply(a.settings)}>
              {i === 0 ? '★ ' : ''}{a.label} ({a.available} available)
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}
