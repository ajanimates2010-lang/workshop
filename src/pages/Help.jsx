import { useState } from 'react';

function Feedback() {
  const [text, setText] = useState('');
  const [status, setStatus] = useState(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus({ kind: 'ok', msg: 'Copied to your clipboard. It has not been sent anywhere.' });
    } catch {
      setStatus({ kind: 'warn', msg: 'Could not copy automatically. Select the text and copy it yourself.' });
    }
  }

  return (
    <section id="feedback" aria-labelledby="fb-h">
      <h2 id="fb-h">Send feedback</h2>
      <div className="notice warn">
        The Workshop has no server, so feedback is <strong>not transmitted</strong>. Write it here, copy it, and send it to
        whoever runs this copy of the app.
      </div>
      <div className="form-row">
        <label htmlFor="fb">Your feedback</label>
        <textarea id="fb" value={text} onChange={(e) => { setText(e.target.value); setStatus(null); }} />
      </div>
      <button className="btn" onClick={copy} disabled={!text.trim()}>Copy feedback</button>
      {status && <div className={`notice ${status.kind}`} role="status">{status.msg}</div>}
    </section>
  );
}

export default function Help() {
  return (
    <div className="container">
      <div className="page-head"><h1>Help</h1></div>
      <div className="prose" style={{ paddingBottom: '2rem' }}>
        <section id="how" aria-labelledby="how-h">
          <h2 id="how-h">How it works</h2>
          <p>The Workshop has five spaces. Learn contains quizzes and printable worksheets; Arcade contains playable games; Studio contains game templates and projects; Workspace gathers local projects and activity; Settings controls the appearance.</p>
          <p>The game library contains built-in examples that you can play and remix, plus your own local games and favourites. Everything is stored in this browser: there are no accounts, cloud sync, or other users. Progress through the redesign is tracked in <code>REDESIGN_PROGRESS.md</code>; Milestones 1–7 are documented in <code>PROGRESS.md</code>.</p>
        </section>
        <section id="nav" aria-labelledby="nav-h">
          <h2 id="nav-h">Navigation and keyboard</h2>
          <p>Use the top bar on desktop or the bottom bar on phones. Press <kbd>Tab</kbd> to move between controls and <kbd>Enter</kbd> to activate. The first Tab stop on every page is “Skip to content”.</p>
          <p>Open Settings to choose system, dark, or light mode, set an accent and background, and adjust typography or spacing. Changes apply immediately and are saved in this browser.</p>
          <p>Press <kbd>Ctrl</kbd>+<kbd>K</kbd> (<kbd>⌘</kbd>+<kbd>K</kbd> on Mac) or <kbd>/</kbd> anywhere to search games, quiz topics, templates, examples and your projects. Use <kbd>↑</kbd> <kbd>↓</kbd> and <kbd>Enter</kbd> to choose a result and <kbd>Esc</kbd> to close. In the game editor, <kbd>Ctrl</kbd>+<kbd>Z</kbd> undoes and <kbd>Ctrl</kbd>+<kbd>Y</kbd> redoes.</p>
        </section>
        <section id="privacy" aria-labelledby="priv-h">
          <h2 id="priv-h">Privacy and storage</h2>
          <p>Appearance preferences, scores, quiz progress, favourites, your profile name and achievements are stored in your browser's LocalStorage. Projects are stored in IndexedDB. Nothing is sent to a server. Clearing your browser data removes all of it, so export projects you want to keep (Workspace → My projects → Project file or Export game).</p><p>“Shared” achievements mean you exported a file; the app cannot see whether you sent it to anyone.</p>
        </section>
        <Feedback />
      </div>
    </div>
  );
}
