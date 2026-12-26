// Builds the files of an exported game. Pure (no DOM, no JSZip) so it can be tested in Node.
import { sanitizeConfig, serializeConfig } from '../engine/config.js';
import { TEMPLATES } from '../engine/templates/index.js';
import { licenseText, getLicense, sanitizeLicense } from './licenses.js';

export const slugify = (s, fallback = 'game') => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || fallback;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// JSON placed inside a JavaScript file: make it safe even if someone later inlines it into HTML.
const jsJson = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

export function buildGameFiles(project, engineSource) {
  const r = sanitizeConfig(project.config);
  if (!r.ok) throw new Error(`Cannot export: ${r.error}`);
  const cfg = r.config, lic = sanitizeLicense(project.license), info = getLicense(lic.id);
  const folder = `${slugify(project.name || cfg.title)}-game`;
  const index = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(cfg.title)}</title>
<style>
html,body{margin:0;background:#0f1115;color:#e5e7eb;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:980px;margin:0 auto;padding:16px}
h1{font-size:1.4rem;margin:.2rem 0}
p{color:#9ca3af;margin:.2rem 0 .8rem}
footer{margin-top:1rem;font-size:.8rem;color:#6b7280}
#error{color:#fca5a5}
</style>
</head>
<body>
<main>
<h1>${esc(cfg.title)}</h1>
<p>${esc(cfg.description)}</p>
<div id="game"></div>
<p id="error" role="alert"></p>
<noscript><p>This game needs JavaScript.</p></noscript>
<footer>Licence: ${esc(info.label)}${lic.holder ? ` &middot; &copy; ${lic.year} ${esc(lic.holder)}` : ''} &middot; Made with The Workshop. See LICENSE.txt and README.txt.</footer>
</main>
<script src="config.js"></script>
<script src="engine.js"></script>
<script src="main.js"></script>
</body>
</html>
`;
  const main = `(function () {
  try {
    var api = WorkshopEngine.createGame(document.getElementById('game'), window.WORKSHOP_GAME_CONFIG, { touchControls: 'auto' });
    window.workshopGame = api;
  } catch (e) {
    document.getElementById('error').textContent = 'Could not start the game: ' + e.message;
  }
})();
`;
  const readme = `${cfg.title}
${'='.repeat(cfg.title.length)}

${cfg.description}

HOW TO PLAY
Open index.html in a modern browser (Chrome, Edge, Firefox or Safari) by double-clicking it.
No internet connection, installation or server is needed.
Click the game, then press Enter to start. Controls:
${TEMPLATES[cfg.template].controls.map(([a, b]) => `  - ${a}: ${b}`).join('\n')}

FILES
  index.html   the page
  engine.js    the game engine (the same code the editor preview uses)
  config.js    this game's settings (loaded by index.html)
  config.json  the same settings as plain JSON: open The Workshop's editor and use "Import config" to edit and re-export
  main.js      starts the game
  LICENSE.txt  licence: ${info.label}

NOTES
  - The game contains no tracking, no network requests and no external files.
  - Made with The Workshop. Template: ${cfg.template}.
  - Licence choices are a convenience and are not legal advice.
${project.remixNote ? `\nREMIX\n  ${project.remixNote}\n` : ''}`;
  return {
    folder,
    zipName: `${folder}.zip`,
    files: {
      'index.html': index,
      'engine.js': engineSource,
      'config.js': `window.WORKSHOP_GAME_CONFIG = ${jsJson(cfg)};\n`,
      'config.json': serializeConfig(cfg) + '\n',
      'main.js': main,
      'README.txt': readme,
      'LICENSE.txt': licenseText(lic, cfg.title) + (project.remixNote ? `\nAttribution: ${String(project.remixNote).replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 200)}\n` : ''),
    },
  };
}
