// Project storage in IndexedDB. Every function resolves to { ok: true, ... } or { ok: false, error } — it never throws,
// so the UI can say honestly when something was NOT saved. Pass a custom IDBFactory for tests.
import { sanitizeConfig } from '../engine/config.js';
import { TEMPLATES } from '../engine/templates/index.js';
import { sanitizeLicense, DEFAULT_LICENSE } from '../export/licenses.js';
import { createSceneDocument, validateSceneDocument } from '../studio/scene/schema.js';

export const DB_NAME = 'workshop-projects';
export const DB_VERSION = 2;
export const RECORD_SCHEMA = 3;
export const PROJECT_FILE_FORMAT = 'workshop-project';
const MAX_PROJECTS = 500;

const err = (e, what) => ({ ok: false, error: `${what}: ${(e && e.message) || e || 'unknown error'}` });

function open(factory) {
  return new Promise((resolve, reject) => {
    if (!factory) { reject(new Error('IndexedDB is not available in this browser (private mode or blocked storage?)')); return; }
    let req;
    try { req = factory.open(DB_NAME, DB_VERSION); } catch (e) { reject(e); return; }
    req.onupgradeneeded = (ev) => {
      const db = req.result;
      // Upgrades are additive and never delete data. 0 → 1 creates the first stores.
      if (ev.oldVersion < 1) {
        const s = db.createObjectStore('projects', { keyPath: 'id' });
        s.createIndex('updatedAt', 'updatedAt');
        db.createObjectStore('meta', { keyPath: 'key' });
      }
      if (ev.oldVersion < 2 && !db.objectStoreNames.contains('sceneAssets')) {
        const assets = db.createObjectStore('sceneAssets', { keyPath: 'id' });
        assets.createIndex('projectId', 'projectId');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('open failed'));
    req.onblocked = () => reject(new Error('The database is blocked by another open tab; close other Workshop tabs and retry.'));
  });
}

const run = (db, mode, fn) => new Promise((resolve, reject) => {
  const tx = db.transaction('projects', mode);
  let result;
  tx.oncomplete = () => resolve(result);
  tx.onerror = () => reject(tx.error || new Error('transaction failed'));
  tx.onabort = () => reject(tx.error || new Error('transaction aborted (storage full or blocked?)'));
  Promise.resolve(fn(tx.objectStore('projects'))).then((r) => { result = r; }, reject);
});
const wrap = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

export const newId = () => (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
const cleanName = (n, fallback) => (typeof n === 'string' ? n.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 60) : '') || fallback;

// Validate + migrate a stored record. Returns { ok, project, warnings } or { ok:false, reason }.
export function readRecord(rec) {
  if (!rec || typeof rec !== 'object' || typeof rec.id !== 'string') return { ok: false, reason: 'Record has no id.' };
  const schema = rec.schema === undefined ? 1 : rec.schema;
  if (!Number.isInteger(schema) || schema < 1) return { ok: false, reason: 'Record has an invalid schema number.' };
  if (schema > RECORD_SCHEMA) return { ok: false, reason: `Saved by a newer version of The Workshop (schema ${schema}). It is left untouched.` };
  const documentType = rec.documentType || 'template';
  if (documentType === 'scene') {
    const checked = validateSceneDocument(rec.sceneDoc);
    if (!checked.ok) return { ok: false, reason: `Scene document is damaged: ${checked.errors.join(' ')}` };
    const now = Date.now();
    return { ok: true, warnings: [], project: {
      id: rec.id, schema: RECORD_SCHEMA, documentType: 'scene', name: cleanName(rec.name, 'Untitled scene project'), sceneDoc: checked.document,
      license: sanitizeLicense(rec.license), createdAt: Number.isFinite(rec.createdAt) ? rec.createdAt : now,
      updatedAt: Number.isFinite(rec.updatedAt) ? rec.updatedAt : now, exportedAt: Number.isFinite(rec.exportedAt) ? rec.exportedAt : null,
      remixOf: typeof rec.remixOf === 'string' ? rec.remixOf.slice(0, 100) : null,
      remixNote: typeof rec.remixNote === 'string' ? rec.remixNote.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 200) : '',
      publishedAt: Number.isFinite(rec.publishedAt) ? rec.publishedAt : null,
    } };
  }
  if (documentType !== 'template') return { ok: false, reason: `Unknown project document type "${String(documentType).slice(0, 30)}".` };
  if (typeof rec.template !== 'string' || !Object.hasOwn(TEMPLATES, rec.template)) return { ok: false, reason: `Unknown template "${String(rec.template).slice(0, 30)}".` };
  const c = sanitizeConfig(rec.config);
  if (!c.ok) return { ok: false, reason: `Game settings are damaged: ${c.error}` };
  if (c.config.template !== rec.template) return { ok: false, reason: 'Game settings do not match the project template.' };
  const now = Date.now();
  return {
    ok: true, warnings: c.warnings,
    project: {
      id: rec.id, schema: RECORD_SCHEMA, documentType: 'template', name: cleanName(rec.name, 'Untitled game'), template: rec.template, config: c.config,
      license: sanitizeLicense(rec.license),
      createdAt: Number.isFinite(rec.createdAt) ? rec.createdAt : now, updatedAt: Number.isFinite(rec.updatedAt) ? rec.updatedAt : now,
      exportedAt: Number.isFinite(rec.exportedAt) ? rec.exportedAt : null, remixOf: typeof rec.remixOf === 'string' ? rec.remixOf.slice(0, 100) : null,
      remixNote: typeof rec.remixNote === 'string' ? rec.remixNote.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 200) : '',
      publishedAt: Number.isFinite(rec.publishedAt) ? rec.publishedAt : null,
    },
  };
}

export function makeProject({ template, name, config, license, remixOf = null, remixNote = '' }) {
  const now = Date.now();
  return { id: newId(), schema: RECORD_SCHEMA, documentType: 'template', name: cleanName(name, 'Untitled game'), template, config, license: sanitizeLicense(license || DEFAULT_LICENSE()), createdAt: now, updatedAt: now, exportedAt: null, remixOf, remixNote, publishedAt: null };
}

export function makeSceneProject({ name = 'My first scene', sceneDoc = createSceneDocument(name), license, remixOf = null, remixNote = '' } = {}) {
  const checked = validateSceneDocument(sceneDoc);
  if (!checked.ok) throw new Error(`Cannot create scene project: ${checked.errors.join(' ')}`);
  const now = Date.now();
  return { id: newId(), schema: RECORD_SCHEMA, documentType: 'scene', name: cleanName(name, 'Untitled scene project'), sceneDoc: checked.document,
    license: sanitizeLicense(license || DEFAULT_LICENSE()), createdAt: now, updatedAt: now, exportedAt: null, remixOf, remixNote, publishedAt: null };
}

// A remix is a new project that remembers where it came from. `source` = { ref, title, author, licenseLabel, template, config }.
export function makeRemix(source, { holder = '' } = {}) {
  const note = `Remix of “${source.title}” by ${source.author || 'unknown author'}${source.licenseLabel ? ` (${source.licenseLabel})` : ''}.`;
  return makeProject({ template: source.template, name: `${source.title} (remix)`, config: JSON.parse(JSON.stringify(source.config)), license: { id: 'all-rights-reserved', holder, year: new Date().getFullYear() }, remixOf: source.ref, remixNote: note });
}

export function createStore(factory = globalThis.indexedDB) {
  let dbp = null;
  const db = () => (dbp = dbp || open(factory).catch((e) => { dbp = null; throw e; }));
  const guard = async (what, fn) => { try { return await fn(await db()); } catch (e) { return err(e, what); } };

  return {
    available: () => guard('Storage check', async () => ({ ok: true })),

    list: () => guard('Could not list projects', async (d) => {
      const all = await run(d, 'readonly', (s) => wrap(s.getAll()));
      const projects = [], damaged = [];
      for (const rec of all) {
        const r = readRecord(rec);
        if (r.ok) projects.push(r.project); else damaged.push({ id: rec && rec.id, reason: r.reason, raw: rec });
      }
      projects.sort((a, b) => b.updatedAt - a.updatedAt);
      return { ok: true, projects, damaged };
    }),

    get: (id) => guard('Could not open the project', async (d) => {
      const rec = await run(d, 'readonly', (s) => wrap(s.get(id)));
      if (!rec) return { ok: false, error: 'That project no longer exists (it may have been deleted).' };
      const r = readRecord(rec);
      return r.ok ? { ok: true, project: r.project, warnings: r.warnings } : { ok: false, error: r.reason, damaged: true };
    }),

    // Upsert. `touch` false keeps updatedAt (used when only marking an export).
    save: (project, { touch = true } = {}) => guard('NOT SAVED', async (d) => {
      const r = readRecord({ ...project, schema: RECORD_SCHEMA });
      if (!r.ok) return { ok: false, error: `NOT SAVED: ${r.reason}` };
      const rec = { ...r.project, updatedAt: touch ? Date.now() : r.project.updatedAt };
      const count = await run(d, 'readwrite', async (s) => {
        const n = await wrap(s.count());
        const exists = await wrap(s.getKey(rec.id));
        if (exists === undefined && n >= MAX_PROJECTS) throw new Error(`Project limit reached (${MAX_PROJECTS}). Delete some projects first.`);
        s.put(rec);
        return n;
      });
      void count;
      return { ok: true, project: rec };
    }),

    remove: (id) => guard('Could not delete', async (d) => { await run(d, 'readwrite', (s) => { s.delete(id); }); return { ok: true }; }),

    duplicate: (id) => guard('Could not duplicate', async (d) => {
      const rec = await run(d, 'readonly', (s) => wrap(s.get(id)));
      const r = readRecord(rec);
      if (!r.ok) return { ok: false, error: r.reason || 'Project not found.' };
      const copy = r.project.documentType === 'scene'
        ? makeSceneProject({ name: `${r.project.name} (copy)`, sceneDoc: r.project.sceneDoc, license: r.project.license, remixOf: r.project.remixOf, remixNote: r.project.remixNote })
        : makeProject({ template: r.project.template, name: `${r.project.name} (copy)`, config: r.project.config, license: r.project.license, remixOf: r.project.remixOf, remixNote: r.project.remixNote });
      await run(d, 'readwrite', async (s) => {
        if (await wrap(s.count()) >= MAX_PROJECTS) throw new Error(`Project limit reached (${MAX_PROJECTS}).`);
        s.put(copy);
      });
      return { ok: true, project: copy };
    }),

    setPublished: (id, on) => guard('Could not change gallery visibility', async (d) => {
      const rec = await run(d, 'readonly', (s) => wrap(s.get(id)));
      const r = readRecord(rec);
      if (!r.ok) return { ok: false, error: r.reason || 'Project not found.' };
      await run(d, 'readwrite', (s) => { s.put({ ...r.project, publishedAt: on ? Date.now() : null }); });
      return { ok: true };
    }),

    markExported: (id) => guard('Could not record the export', async (d) => {
      const rec = await run(d, 'readonly', (s) => wrap(s.get(id)));
      const r = readRecord(rec);
      if (!r.ok) return { ok: false, error: r.reason || 'Project not found.' };
      await run(d, 'readwrite', (s) => { s.put({ ...r.project, exportedAt: Date.now() }); });
      return { ok: true };
    }),

    close: async () => { try { (await dbp)?.close(); } catch { /* ignore */ } dbp = null; },
  };
}

// ---- portable project file (.workshop-project.json) ----
export function serializeProject(p) {
  if (p.documentType === 'scene') return JSON.stringify({ format: PROJECT_FILE_FORMAT, version: 3, documentType: 'scene', name: p.name, license: p.license, sceneDoc: p.sceneDoc }, null, 2);
  return JSON.stringify({ format: PROJECT_FILE_FORMAT, version: 1, name: p.name, template: p.template, license: p.license, remixOf: p.remixOf || null, remixNote: p.remixNote || '', config: p.config }, null, 2);
}
export function parseProjectFile(text) {
  if (typeof text !== 'string' || text.length > 2_100 * 1024) return { ok: false, error: 'That file is too large to be a Workshop project (limit 2 MB).' };
  let raw; try { raw = JSON.parse(text); } catch { return { ok: false, error: 'That is not valid JSON.' }; }
  if (!raw || typeof raw !== 'object' || raw.format !== PROJECT_FILE_FORMAT) return { ok: false, error: 'This is not a Workshop project file (missing format "workshop-project").' };
  if (raw.version === 2 || raw.version === 3) {
    if (raw.documentType !== 'scene') return { ok: false, error: `Version ${raw.version} project files must contain a scene document.` };
    const checked = validateSceneDocument(raw.sceneDoc);
    if (!checked.ok) return { ok: false, error: `The scene document is not usable: ${checked.errors.join(' ')}` };
    return { ok: true, warnings: [], project: makeSceneProject({ name: raw.name, sceneDoc: checked.document, license: raw.license }) };
  }
  if (raw.version !== 1) return { ok: false, error: `Unsupported project file version ${JSON.stringify(raw.version)}.` };
  const c = sanitizeConfig(raw.config);
  if (!c.ok) return { ok: false, error: `The game settings inside are not usable: ${c.error}` };
  return { ok: true, warnings: c.warnings, project: makeProject({ template: c.config.template, name: raw.name, config: c.config, license: raw.license, remixOf: typeof raw.remixOf === 'string' ? raw.remixOf.slice(0, 100) : null, remixNote: typeof raw.remixNote === 'string' ? raw.remixNote.slice(0, 200) : '' }) };
}
