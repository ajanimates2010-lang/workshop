import { useState } from 'react';
import { Link } from 'react-router-dom';
import SettingsForm, { SettingsPreview } from '../quiz/ui/SettingsForm.jsx';
import Worksheet from '../quiz/ui/Worksheet.jsx';
import { useSettings } from '../quiz/ui/useSettings.js';
import { getSubject } from '../quiz/bank/index.js';
import { buildQuiz } from '../quiz/engine.js';
import { seededRandom } from '../quiz/generator.js';
import { trackRecent } from '../storage/recent.js';
import Icon from '../components/Icon.jsx';

const PRINT_CLASSES = ['print-worksheet', 'print-key', 'print-both'];

function printSection(which) {
  const body = document.body;
  PRINT_CLASSES.forEach((c) => body.classList.remove(c));
  body.classList.add(`print-${which}`);
  const clean = () => PRINT_CLASSES.forEach((c) => body.classList.remove(c));
  window.addEventListener('afterprint', clean, { once: true });
  window.print();
}

export default function TeacherPage() {
  const s = useSettings();
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [sheet, setSheet] = useState(null);
  const [tab, setTab] = useState('worksheet');

  const canGenerate = s.available > 0 && !s.countError && s.settings.topics.length > 0 && s.settings.formats.length > 0;

  const generate = () => {
    const b = buildQuiz(s.pool, s.settings, seededRandom(s.seed));
    if (!b.questions.length) return;
    const subj = getSubject(s.settings.subject);
    setSheet({
      title: title.trim() || `${subj.title} worksheet`, note: note.trim(), subjectTitle: subj.title,
      questions: b.questions, requested: b.requested, available: b.available, seed: s.seed,
    });
    setTab('worksheet');
    s.refresh();
    trackRecent({ id: 'tool:teacher', title: 'Teacher worksheets', zone: 'Learn', path: '/learn/worksheets', kind: 'tool' });
  };

  return (
    <div className="container productive teacher" style={{ '--accent': 'var(--productive)' }}>
      <div className="page-head no-print">
        <Link to="/learn" className="back-link">← Learn</Link>
        <h1>Teacher worksheets</h1>
        <p className="lead muted">Generate a printable worksheet and a separate answer key using your selected question sources.</p>
      </div>

      <div className="no-print">
        <div className="card meta-fields">
          <div className="form-row"><label htmlFor="ws-title">Worksheet title (optional)</label><input id="ws-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Class 10 Physics: Kinematics" /></div>
          <div className="form-row"><label htmlFor="ws-note">Class or note (optional)</label><input id="ws-note" type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Section B" /></div>
        </div>
        <div className="builder-grid">
          <SettingsForm s={s} />
          <SettingsPreview s={s} />
        </div>
        <div className="start-row">
          <button type="button" className="btn big" disabled={!canGenerate} onClick={generate}>
            {sheet ? 'Generate a new worksheet' : 'Generate worksheet'}
          </button>
          {canGenerate && s.available < s.settings.count && <span className="muted small">Will contain the {s.available} available questions, not {s.settings.count}.</span>}
        </div>
      </div>

      {sheet && (
        <section className="sheet-area" aria-labelledby="out-h">
          <div className="no-print">
            <h2 id="out-h">Preview</h2>
            <p className="muted small">Worksheet generation seed {sheet.seed}</p>
            {sheet.available < sheet.requested && (
              <div className="notice warn" role="status">This worksheet has {sheet.questions.length} question{sheet.questions.length === 1 ? '' : 's'} because only {sheet.available} matched your settings (you asked for {sheet.requested}).</div>
            )}
            <div className="chips" role="tablist" aria-label="Preview">
              <button type="button" role="tab" aria-selected={tab === 'worksheet'} className="chip" aria-pressed={tab === 'worksheet'} onClick={() => setTab('worksheet')}>Worksheet</button>
              <button type="button" role="tab" aria-selected={tab === 'key'} className="chip" aria-pressed={tab === 'key'} onClick={() => setTab('key')}>Answer key</button>
            </div>
            <div className="print-actions">
              <button type="button" className="btn" onClick={() => printSection('worksheet')}><Icon name="Printer" size={18} /> Print worksheet</button>
              <button type="button" className="btn ghost" onClick={() => printSection('key')}><Icon name="Printer" size={18} /> Print answer key</button>
              <button type="button" className="btn ghost" onClick={() => printSection('both')}><Icon name="Printer" size={18} /> Print both (separate pages)</button>
            </div>
            <p className="muted small">To get a PDF, choose “Save as PDF” as the destination in your browser's print window. The worksheet and the answer key always start on separate pages.</p>
          </div>
          <Worksheet sheet={sheet} active={tab} />
        </section>
      )}
    </div>
  );
}
