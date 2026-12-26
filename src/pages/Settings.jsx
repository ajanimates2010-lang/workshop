import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { useTheme } from '../components/ThemeContext.jsx';

export default function Settings() {
  const {
    theme, themePreference, accent, density, font, background, backgroundStart, backgroundEnd, updatePreference,
  } = useTheme();
  const [storageNotice, setStorageNotice] = useState('');

  const apply = (key, value) => {
    const saved = updatePreference(key, value);
    setStorageNotice(saved ? '' : 'The change is active for this session, but browser storage blocked saving it.');
  };
  const update = (key) => (event) => apply(key, event.target.value);

  return (
    <div className="container settings-page">
      <div className="page-head">
        <span className="eyebrow"><Icon name="Palette" size={16} /> Interface preferences</span>
        <h1>Settings</h1>
        <p className="lead muted">Make the Workshop easier to read and more comfortable to use. Changes apply right away and stay in this browser.</p>
      </div>

      <div className="settings-grid">
        <section className="card settings-card" aria-labelledby="appearance-h">
          <div className="settings-title"><span className="settings-icon"><Icon name="Palette" /></span><div><h2 id="appearance-h">Appearance</h2><p className="muted">Color and background choices affect this device only.</p></div></div>
          <div className="settings-fields">
            <div className="setting-row">
              <div><label htmlFor="pref-theme">Color mode</label><small className="muted">System follows your device preference. Current mode: {theme}.</small></div>
              <select id="pref-theme" value={themePreference} onChange={(event) => apply('theme', event.target.value === 'system' ? null : event.target.value)}>
                <option value="system">System</option><option value="dark">Dark</option><option value="light">Light</option>
              </select>
            </div>
            <div className="setting-row">
              <div><label htmlFor="pref-accent">Accent color</label><small className="muted">Used for primary actions, focus rings, and highlights.</small></div>
              <input id="pref-accent" type="color" value={accent} onChange={update('accent')} aria-label="Choose accent color" />
            </div>
            <div className="setting-row">
              <div><label htmlFor="pref-background">Background style</label><small className="muted">Choose a pattern, built-in wallpaper, custom gradient, or plain surface.</small></div>
              <select id="pref-background" value={background} onChange={update('background')}>
                <option value="grid">Blueprint grid pattern</option><option value="blueprint">Blueprint image</option><option value="aurora">Aurora image</option><option value="circuit">Circuit image</option><option value="gradient">Custom gradient</option><option value="plain">Plain</option>
              </select>
            </div>
            {background === 'gradient' && <div className="setting-color-pair">
              <div><label htmlFor="pref-bg-start">Gradient start</label><input id="pref-bg-start" type="color" value={backgroundStart} onChange={update('backgroundStart')} /></div>
              <div><label htmlFor="pref-bg-end">Gradient end</label><input id="pref-bg-end" type="color" value={backgroundEnd} onChange={update('backgroundEnd')} /></div>
            </div>}
          </div>
        </section>

        <section className="card settings-card" aria-labelledby="interface-h">
          <div className="settings-title"><span className="settings-icon"><Icon name="Settings2" /></span><div><h2 id="interface-h">Interface</h2><p className="muted">Adjust spacing and type for the whole app.</p></div></div>
          <div className="settings-fields">
            <div className="setting-row">
              <div><label htmlFor="pref-density">Interface density</label><small className="muted">Compact mode reduces card spacing and padding.</small></div>
              <select id="pref-density" value={density} onChange={update('density')}>
                <option value="comfortable">Comfortable</option><option value="compact">Compact</option>
              </select>
            </div>
            <div className="setting-row">
              <div><label htmlFor="pref-font">Typography</label><small className="muted">Monospace applies the developer-style font across the interface.</small></div>
              <select id="pref-font" value={font} onChange={update('font')}>
                <option value="system">System sans-serif</option><option value="mono">Monospace</option>
              </select>
            </div>
            <div className="settings-preview" aria-live="polite">
              <span className="badge">Live preview</span>
              <strong>The Workshop</strong>
              <span className="muted">Your selected accent and type style are active now.</span>
              <span><span className="settings-dot" style={{ background: accent }} /> Accent sample</span>
            </div>
          </div>
        </section>
      </div>

      {storageNotice && <div className="notice warn" role="status">{storageNotice}</div>}

      <section className="section" aria-labelledby="storage-h">
        <div className="card storage-card">
          <div><h2 id="storage-h">Storage and accounts</h2><p className="muted">This version keeps your projects and activity in this browser. Cloud accounts and sync are not enabled.</p></div>
          <div className="dev-actions">
            <Link className="btn ghost" to="/studio/projects"><Icon name="FolderOpen" size={18} /> Manage project backups</Link>
            <Link className="btn ghost" to="/workspace#study-h"><Icon name="NotebookPen" size={18} /> Open study backups</Link>
            <Link className="btn ghost" to="/help#privacy"><Icon name="Info" size={18} /> Storage and privacy details</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
