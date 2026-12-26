import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeConfig } from '../src/engine/config.js';
import { buildGameFiles } from '../src/export/gameFiles.js';
import { parseProjectFile } from '../src/storage/projects.js';

const evil = '</title><script>alert(1)</script>"\'&';
test('hostile title/description cannot inject markup into the exported index.html', () => {
  const r = sanitizeConfig({ format: 'workshop-game', version: 1, template: 'runner', title: evil, description: evil });
  assert.ok(r.ok, JSON.stringify(r));
  const files = buildGameFiles({ config: r.config, license: { id: 'mit', holder: evil, year: 2026 }, name: evil });
  const f = files.files;
  for (const name of ['index.html', 'config.js', 'main.js']) assert.ok(!String(f[name]).includes('<script>alert'), name + ' contains an injected script tag');
  assert.ok(!/<\/title><script>/.test(f['index.html']));
});
test('prototype pollution payloads in configs and project files do nothing', () => {
  const payload = JSON.parse('{"format":"workshop-game","version":1,"template":"runner","__proto__":{"polluted":1},"gameplay":{"__proto__":{"polluted2":1},"constructor":{"prototype":{"polluted3":1}}}}');
  sanitizeConfig(payload);
  parseProjectFile(JSON.stringify({ format: 'workshop-project', version: 1, project: { name: 'x', template: 'runner', config: payload } }));
  assert.equal({}.polluted, undefined); assert.equal({}.polluted2, undefined); assert.equal({}.polluted3, undefined);
});
test('oversized and non-JSON project files are rejected, never executed', () => {
  assert.equal(parseProjectFile('not json').ok, false);
  assert.equal(parseProjectFile('x'.repeat(2_000_000)).ok, false);
  assert.equal(parseProjectFile('{"format":"workshop-project","version":1,"project":{"config":"() => alert(1)"}}').ok, false);
});
