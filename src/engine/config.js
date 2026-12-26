// Game config: defaults, editor schema and validation. A config is plain JSON data — never code — so importing
// one can never execute anything. Unknown fields are dropped; invalid values are corrected with a warning.
import { TEMPLATES, TEMPLATE_LIST } from './templates/index.js';
import { clamp, getPath, setPath, clone } from './util.js';

export const FORMAT = 'workshop-game';
export const VERSION = 1;
const MAX_JSON = 200 * 1024;
const HEX = /^#[0-9a-f]{6}$/i;

const bgOptions = [{ value: 'solid', label: 'Solid' }, { value: 'gradient', label: 'Gradient' }, { value: 'stars', label: 'Stars' }, { value: 'grid', label: 'Grid' }];

const DETAILS = [
  { path: 'title', label: 'Game title', type: 'text', section: 'Details', max: 60 },
  { path: 'description', label: 'Description', type: 'textarea', section: 'Details', max: 240 },
];
const LOOK = [
  { path: 'appearance.character.shape', label: 'Character shape', type: 'select', section: 'Appearance', options: [{ value: 'square', label: 'Square' }, { value: 'round', label: 'Round' }, { value: 'triangle', label: 'Triangle' }, { value: 'ghost', label: 'Ghost' }] },
  { path: 'appearance.character.color', label: 'Character colour', type: 'color', section: 'Appearance' },
  { path: 'appearance.character.eyes', label: 'Eyes', type: 'toggle', section: 'Appearance' },
  { path: 'appearance.background.type', label: 'Background', type: 'select', section: 'Appearance', options: bgOptions },
  { path: 'appearance.background.color1', label: 'Background colour', type: 'color', section: 'Appearance' },
  { path: 'appearance.background.color2', label: 'Background accent colour', type: 'color', section: 'Appearance', when: (c) => c.appearance.background.type !== 'solid' },
  { path: 'appearance.colors.solid', label: 'Ground & walls', type: 'color', section: 'Appearance' },
  { path: 'appearance.colors.accent', label: 'Collectibles & goals', type: 'color', section: 'Appearance' },
  { path: 'appearance.colors.danger', label: 'Enemies & hazards', type: 'color', section: 'Appearance' },
];
const SOUND = [
  { path: 'sound.enabled', label: 'Sound effects', type: 'toggle', section: 'Sound' },
  { path: 'sound.style', label: 'Sound style', type: 'select', section: 'Sound', options: [{ value: 'retro', label: 'Retro beeps' }, { value: 'soft', label: 'Soft tones' }], when: (c) => c.sound.enabled },
];

export const SECTIONS = ['Details', 'Gameplay', 'Appearance', 'Sound'];
export const getSchema = (templateId) => [...DETAILS, ...(TEMPLATES[templateId]?.schema || []), ...LOOK, ...SOUND];

export function createDefaultConfig(templateId) {
  const t = Object.hasOwn(TEMPLATES, templateId) ? TEMPLATES[templateId] : null;
  if (!t) throw new Error(`Unknown template: ${templateId}`);
  return clone({
    format: FORMAT, version: VERSION, template: t.id, title: t.name, description: t.description,
    appearance: { character: { shape: 'square', color: '#f5a524', eyes: true }, background: t.defaultBackground, colors: t.defaultColors },
    gameplay: t.defaults,
    sound: { enabled: true, style: 'retro' },
  });
}

function fixRange(v, e) {
  const step = e.step || 1;
  let n = clamp(Math.round((v - e.min) / step) * step + e.min, e.min, e.max);
  const dec = (String(step).split('.')[1] || '').length;
  n = Number(n.toFixed(dec));
  return n;
}

export function sanitizeConfig(input) {
  const warnings = [];
  let raw = input;
  if (typeof raw === 'string') {
    if (raw.length > MAX_JSON) return { ok: false, error: 'That file is too large to be a game config (limit 200 kB).' };
    try { raw = JSON.parse(raw); } catch { return { ok: false, error: 'That is not valid JSON.' }; }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'A game config must be a JSON object.' };
  if (raw.format !== FORMAT) return { ok: false, error: 'This is not a Workshop game config (missing format "workshop-game").' };
  if (raw.version !== VERSION) return { ok: false, error: `Unsupported config version ${JSON.stringify(raw.version)}; this build reads version ${VERSION}.` };
  const tpl = typeof raw.template === 'string' && Object.hasOwn(TEMPLATES, raw.template) ? TEMPLATES[raw.template] : null;
  if (!tpl) return { ok: false, error: `Unknown template "${String(raw.template).slice(0, 30)}". Expected one of: ${TEMPLATE_LIST.map((t) => t.id).join(', ')}.` };

  const cfg = createDefaultConfig(tpl.id);
  for (const e of getSchema(tpl.id)) {
    const v = getPath(raw, e.path);
    if (v === undefined) continue;
    const def = getPath(cfg, e.path);
    let out = def;
    if (e.type === 'range') {
      if (typeof v !== 'number' || !Number.isFinite(v)) warnings.push(`${e.label}: not a number, using ${def}.`);
      else { out = fixRange(v, e); if (out !== v) warnings.push(`${e.label}: ${v} adjusted to ${out} (allowed ${e.min}–${e.max}).`); }
    } else if (e.type === 'select') {
      if (e.options.some((o) => o.value === v)) out = v; else warnings.push(`${e.label}: unknown option, using "${def}".`);
    } else if (e.type === 'toggle') {
      if (typeof v === 'boolean') out = v; else warnings.push(`${e.label}: expected true or false, using ${def}.`);
    } else if (e.type === 'color') {
      if (typeof v === 'string' && HEX.test(v)) out = v.toLowerCase(); else warnings.push(`${e.label}: expected a colour like #aabbcc, using ${def}.`);
    } else if (e.type === 'text' || e.type === 'textarea') {
      if (typeof v !== 'string') warnings.push(`${e.label}: expected text, using the default.`);
      else {
        let t = v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '');
        if (e.type === 'text') t = t.replace(/[\r\n]+/g, ' ');
        t = t.trim();
        if (t.length > e.max) { t = t.slice(0, e.max); warnings.push(`${e.label}: shortened to ${e.max} characters.`); }
        out = t || def;
      }
    }
    setPath(cfg, e.path, out);
  }
  if (tpl.normalize) tpl.normalize(cfg, (w) => warnings.push(w));
  return { ok: true, config: cfg, warnings };
}

export function serializeConfig(cfg) { return JSON.stringify(cfg, null, 2); }
