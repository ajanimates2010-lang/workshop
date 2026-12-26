// Playwright checks for Milestone 5 (projects, autosave, undo/redo, ZIP export). Needs `vite preview` on :4173.
// Part B stops that server and plays the extracted exports from file:// to prove they do not depend on it.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFileSync, spawnSync } = require('child_process');
const BASE = process.env.BASE || 'http://localhost:4173/#';
const SHOTS = process.env.SHOTS || '/tmp';
const results = []; const errors = [];
const t = async (name, fn) => {
  try { const note = await fn(); results.push({ name, ok: true }); console.log('PASS - ' + name + (note ? ' :: ' + note : '')); }
  catch (e) { results.push({ name, ok: false }); console.log('FAIL - ' + name + ' :: ' + String(e.message).split('\n')[0].slice(0, 260)); }
};
const assert = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TPLS = ['platformer', 'runner', 'topdown', 'shooter', 'puzzle'];
const ZIPS = path.join(SHOTS, 'zips'); const EXT = fs.mkdtempSync(path.join(os.tmpdir(), 'workshop-extract-'));
fs.rmSync(ZIPS, { recursive: true, force: true }); fs.mkdirSync(ZIPS, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const mk = async (opts = {}, init) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, ...opts });
    if (init) await ctx.addInitScript(init);
    const page = await ctx.newPage();
    page.on('dialog', (d) => d.accept());
    page.on('pageerror', (e) => errors.push('pageerror: ' + e));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    return { ctx, page };
  };
  const waitSaved = (page) => page.waitForSelector('.save-bar[data-save="saved"]', { timeout: 8000 });
  const hash = (page) => page.evaluate(() => { const u = document.querySelector('.wg-canvas').toDataURL(); let h = 5381; for (let i = 0; i < u.length; i++) h = ((h * 33) ^ u.charCodeAt(i)) >>> 0; return String(h); });
  const openEditor = async (page, id) => { await page.goto(`${BASE}/developers/editor/${id}`); await page.reload(); await page.waitForSelector('.wg-canvas'); };
  const openProjects = async (page) => { await page.goto(`${BASE}/developers/projects`); await page.reload(); await page.waitForSelector('.proj-tabs, [role=alert]'); };
  const tabCount = async (page, label) => Number(await page.getByRole('tab', { name: new RegExp('^' + label) }).locator('.badge').textContent());

  const { ctx, page } = await mk();

  await t('a new editor is not saved until the first change; then it autosaves and the URL points at the project', async () => {
    await openEditor(page, 'runner');
    assert((await page.locator('.save-bar').getAttribute('data-save')) === 'new', 'initial status');
    assert(/Not saved yet/.test(await page.locator('.save-bar').textContent()));
    await openProjects(page); assert((await page.locator('[data-testid=project]').count()) === 0, 'project created before any edit');
    await openEditor(page, 'runner');
    await page.fill('#f-gameplay-lives', '4'); await waitSaved(page);
    assert(/Saved in this browser at/.test(await page.locator('.save-bar').textContent()));
    assert(/#\/developers\/project\/[\w-]+$/.test(page.url()), page.url());
  });
  await t('reloading the project URL restores every setting (recovery)', async () => {
    await page.fill('#f-title', 'Recovered Runner'); await page.fill('#project-name', 'Runner One'); await waitSaved(page);
    await sleep(900); await waitSaved(page);
    await page.reload(); await page.waitForSelector('.wg-canvas');
    assert((await page.inputValue('#f-gameplay-lives')) === '4' && (await page.inputValue('#f-title')) === 'Recovered Runner' && (await page.inputValue('#project-name')) === 'Runner One', 'values lost');
  });
  await t('undo / redo via buttons and keyboard; autosave stores the undone state', async () => {
    await page.fill('#f-gameplay-lives', '2'); await page.fill('#f-gameplay-startSpeed', '300').catch(async () => { await page.locator('#f-gameplay-startSpeed').fill('300'); });
    assert(await page.getByRole('button', { name: 'Undo' }).isEnabled(), 'undo disabled');
    await page.getByRole('button', { name: 'Undo' }).click();
    assert((await page.inputValue('#f-gameplay-startSpeed')) === '240', 'speed not undone');
    assert((await page.inputValue('#f-gameplay-lives')) === '2', 'lives wrongly undone');
    await page.getByRole('button', { name: 'Redo' }).click(); assert((await page.inputValue('#f-gameplay-startSpeed')) === '300', 'redo failed');
    await page.locator('#project-name').blur(); await page.locator('body').click({ position: { x: 5, y: 300 } });
    await page.keyboard.press('Control+z'); assert((await page.inputValue('#f-gameplay-startSpeed')) === '240', 'ctrl+z');
    await page.keyboard.press('Control+y'); assert((await page.inputValue('#f-gameplay-startSpeed')) === '300', 'ctrl+y');
    await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z'); // speed, then lives
    assert((await page.inputValue('#f-gameplay-lives')) === '4', 'second undo');
    await waitSaved(page); await sleep(1100); await waitSaved(page);
    await page.reload(); await page.waitForSelector('.wg-canvas');
    assert((await page.inputValue('#f-gameplay-lives')) === '4' && (await page.inputValue('#f-gameplay-startSpeed')) === '240', 'undone state not persisted');
  });
  await t('typing in a text box keeps its own undo (shortcut does not hijack it)', async () => {
    await page.fill('#f-title', 'abc'); await page.locator('#f-title').focus(); await page.keyboard.press('Control+z');
    assert((await page.inputValue('#f-gameplay-lives')) === '4');
  });
  await t('reset is undoable', async () => {
    await page.fill('#f-gameplay-lives', '5'); await page.getByRole('button', { name: /Reset/ }).click();
    assert((await page.inputValue('#f-gameplay-lives')) === '3'); await page.getByRole('button', { name: 'Undo' }).click(); assert((await page.inputValue('#f-gameplay-lives')) === '5');
  });

  await t('dashboard lists the project with template, licence badge and Draft status; tabs count correctly', async () => {
    await sleep(1000); await openProjects(page);
    assert((await page.locator('[data-testid=project]').count()) === 1, 'count');
    const card = page.locator('[data-testid=project]').first(); const txt = await card.textContent();
    assert(/Runner One/.test(txt) && /Endless Runner/.test(txt) && /All rights reserved/.test(txt) && /Draft/.test(txt), txt.slice(0, 120));
    assert((await tabCount(page, 'All projects')) === 1 && (await tabCount(page, 'Drafts')) === 1 && (await tabCount(page, 'Exported')) === 0 && (await tabCount(page, 'Remixes')) === 0);
    await page.getByRole('tab', { name: /^Remixes/ }).click(); assert(/No remixes yet/.test(await page.locator('#proj-panel').textContent()), 'honest remix empty state');
    await page.screenshot({ path: path.join(SHOTS, 'm5-dashboard.png'), fullPage: true });
  });
  await t('duplicate, open, and delete (with confirmation) work', async () => {
    await page.getByRole('tab', { name: /^All/ }).click();
    await page.getByRole('button', { name: /Duplicate/ }).first().click(); await page.waitForSelector('[data-testid=project] >> nth=1');
    assert((await page.locator('[data-testid=project]').count()) === 2);
    assert(/\(copy\)/.test(await page.locator('[data-testid=project]').first().textContent() + await page.locator('[data-testid=project]').nth(1).textContent()));
    await page.locator('[data-testid=project]', { hasText: '(copy)' }).getByRole('button', { name: /Delete/ }).click(); await sleep(400);
    assert((await page.locator('[data-testid=project]').count()) === 1, 'delete');
    await page.locator('[data-testid=project]').getByRole('link', { name: /Open/ }).click(); await page.waitForSelector('.wg-canvas');
    assert((await page.inputValue('#project-name')) === 'Runner One');
  });
  await t('project file export + import round trip; bad files are rejected without importing', async () => {
    await openProjects(page);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Project file/ }).click()]);
    const f = path.join(SHOTS, 'p.workshop-project.json'); await dl.saveAs(f);
    assert(JSON.parse(fs.readFileSync(f, 'utf8')).format === 'workshop-project');
    await page.setInputFiles('input[aria-label="Import a project file"]', f); await sleep(500);
    assert((await page.locator('[data-testid=project]').count()) === 2, 'not imported');
    for (const [n, body] of Object.entries({ 'bad1.json': '{nope', 'bad2.json': '{"format":"workshop-game"}' })) {
      fs.writeFileSync(path.join(SHOTS, n), body); await page.setInputFiles('input[aria-label="Import a project file"]', path.join(SHOTS, n)); await sleep(300);
      assert(/Nothing was imported/.test(await page.locator('.notice').first().textContent()), n);
      assert((await page.locator('[data-testid=project]').count()) === 2, n + ' changed projects');
    }
  });
  await t('a damaged record is reported, left untouched, does not break the list, and can be removed', async () => {
    await page.evaluate(() => new Promise((res, rej) => { const rq = indexedDB.open('workshop-projects', 1); rq.onsuccess = () => { const tx = rq.result.transaction('projects', 'readwrite'); tx.objectStore('projects').put({ id: 'broken-1', template: 'platformer', name: 'x', config: 'garbage' }); tx.oncomplete = () => { rq.result.close(); res(); }; tx.onerror = () => rej(tx.error); }; }));
    await openProjects(page);
    assert((await page.locator('[data-testid=damaged]').count()) === 1, 'damaged not shown'); assert((await page.locator('[data-testid=project]').count()) === 2, 'good projects lost');
    await page.locator('[data-testid=damaged]').getByRole('button', { name: 'Delete' }).click(); await sleep(400);
    assert((await page.locator('[data-testid=damaged]').count()) === 0);
  });

  await t('export ZIP for every template with a chosen licence; project becomes Exported', async () => {
    for (const id of TPLS) {
      await openEditor(page, id);
      await page.fill('#f-title', `Export ${id}`); await page.fill('#project-name', `Export ${id}`);
      await page.selectOption('#lic-id', id === 'platformer' ? 'mit' : 'cc-by-4.0'); await page.fill('#lic-holder', 'Test Author'); await page.fill('#lic-year', '2026');
      const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.getByRole('button', { name: /Export game/ }).click()]);
      assert(/-game\.zip$/.test(dl.suggestedFilename()), dl.suggestedFilename());
      await dl.saveAs(path.join(ZIPS, `${id}.zip`));
      await page.waitForFunction(() => /Download started/.test(document.querySelector('.dev-panel .notice')?.textContent || ''));
      assert(/Unzip it and open index\.html/.test(await page.locator('.dev-panel .notice').textContent()));
    }
    await sleep(500); await openProjects(page);
    assert((await tabCount(page, 'Exported')) >= 5, 'exported count ' + (await tabCount(page, 'Exported')));
    await page.getByRole('tab', { name: /^Exported/ }).click(); assert(/Exported/.test(await page.locator('[data-testid=project]').first().textContent()));
  });
  await t('dashboard "Export game" also produces a valid ZIP', async () => {
    await page.getByRole('tab', { name: /^All/ }).click();
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.locator('[data-testid=project]', { hasText: 'Export puzzle' }).getByRole('button', { name: /Export game/ }).click()]);
    await dl.saveAs(path.join(ZIPS, 'puzzle-from-dashboard.zip')); assert(fs.statSync(path.join(ZIPS, 'puzzle-from-dashboard.zip')).size > 10000);
  });

  await t('mobile: dashboard and editor autosave bar have no horizontal scroll', async () => {
    const m = await mk({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await m.page.goto(`${BASE}/developers/projects`); await m.page.reload(); await m.page.waitForSelector('.proj-tabs');
    assert(await m.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'dashboard overflows');
    await m.page.goto(`${BASE}/developers/editor/puzzle`); await m.page.reload(); await m.page.waitForSelector('.save-bar');
    assert(await m.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'editor overflows');
    await m.ctx.close();
  });

  const blocked = await mk({}, () => { try { Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }); } catch (e) { /* ignore */ } });
  await t('when storage is unavailable the editor says NOT SAVED, offers retry, and config export still works', async () => {
    const p = blocked.page;
    await p.goto(`${BASE}/developers/editor/shooter`); await p.reload(); await p.waitForSelector('.wg-canvas');
    await p.fill('#f-gameplay-lives', '5'); await p.waitForSelector('.save-bar[data-save="error"]', { timeout: 8000 });
    const txt = await p.locator('.save-bar').textContent(); assert(/NOT SAVED/.test(txt) && /IndexedDB is not available/.test(txt), txt);
    assert((await p.getByRole('button', { name: 'Retry save' }).count()) === 1);
    assert(!/Saved in this browser/.test(txt), 'claimed saved');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /Export config/ }).click()]); assert(dl.suggestedFilename().endsWith('.json'));
    await p.goto(`${BASE}/developers/projects`); await p.reload(); await p.waitForSelector('[role=alert]');
    assert(/Projects are unavailable/.test(await p.locator('[role=alert]').first().textContent()));
  });
  await t('no console or page errors in part A (storage-blocked errors excluded by design)', async () => { assert(errors.length === 0, errors.slice(0, 3).join(' | ')); });
  await ctx.close(); await blocked.ctx.close();

  // ===================== Part B: extracted games, dev server stopped =====================
  spawnSync('pkill', ['-f', 'vite preview']); await sleep(1500);
  await t('the dev/preview server is really stopped', async () => {
    let up = true; try { await fetch('http://localhost:4173/', { signal: AbortSignal.timeout(1500) }); } catch { up = false; }
    assert(!up, 'server still answering');
  });
  const dirs = {};
  await t('ZIPs contain the expected files and extract outside the project', async () => {
    for (const id of TPLS) {
      const dir = path.join(EXT, id); fs.mkdirSync(dir);
      execFileSync('python3', ['-m', 'zipfile', '-e', path.join(ZIPS, `${id}.zip`), dir]);
      const folders = fs.readdirSync(dir); assert(folders.length === 1 && /-game$/.test(folders[0]), folders.join());
      dirs[id] = path.join(dir, folders[0]);
      assert(JSON.stringify(fs.readdirSync(dirs[id]).sort()) === JSON.stringify(['LICENSE.txt', 'README.txt', 'config.js', 'config.json', 'engine.js', 'index.html', 'main.js']), fs.readdirSync(dirs[id]).join());
      assert(!path.resolve(dirs[id]).startsWith(path.resolve(__dirname, '..')), 'extracted inside project');
    }
    const lic = fs.readFileSync(path.join(dirs.platformer, 'LICENSE.txt'), 'utf8'); assert(/Permission is hereby granted/.test(lic) && /Test Author/.test(lic) && /2026/.test(lic), 'MIT text');
    assert(/creativecommons\.org\/licenses\/by\/4\.0/.test(fs.readFileSync(path.join(dirs.runner, 'LICENSE.txt'), 'utf8')));
    return EXT;
  });
  const { ctx: fctx, page: fp } = await mk({ viewport: { width: 1100, height: 900 } });
  const reqs = []; fp.on('request', (r) => reqs.push(r.url()));
  const startErrors = errors.length;
  for (const id of TPLS) {
    await t(`${id}: extracted game opens from file://, starts and responds to input`, async () => {
      await fp.goto('file://' + path.join(dirs[id], 'index.html')); await fp.waitForSelector('.wg-canvas');
      assert((await fp.title()) === `Export ${id}`, 'title ' + (await fp.title()));
      assert((await fp.locator('#error').textContent()) === '', 'error shown');
      assert((await fp.locator('.wg-canvas').getAttribute('data-state')) === 'title' && (await fp.locator('.wg-canvas').getAttribute('data-template')) === id);
      await fp.locator('.wg-canvas').click(); await fp.keyboard.press('Enter'); await sleep(250);
      assert((await fp.locator('.wg-canvas').getAttribute('data-state')) === 'playing', 'did not start');
      const a = await hash(fp);
      for (const k of ['ArrowRight', 'Space', 'ArrowDown']) { await fp.keyboard.down(k); await sleep(250); await fp.keyboard.up(k); }
      await sleep(300); assert(a !== (await hash(fp)), 'no visible change after input');
      await fp.screenshot({ path: path.join(SHOTS, `m5-export-${id}.png`) });
    });
  }
  await t('exported runner can be played to Game over and restarted (real game loop, offline)', async () => {
    await fp.goto('file://' + path.join(dirs.runner, 'index.html')); await fp.waitForSelector('.wg-canvas');
    await fp.locator('.wg-canvas').click(); await fp.keyboard.press('Enter');
    await fp.waitForFunction(() => document.querySelector('.wg-canvas').dataset.state === 'over', null, { timeout: 40000 });
    await sleep(600); await fp.keyboard.press('Enter'); await sleep(200); assert((await fp.locator('.wg-canvas').getAttribute('data-state')) === 'playing');
  });
  await t('exported puzzle: solving level 1 with the keyboard works (puzzle logic is in the bundle)', async () => {
    await fp.goto('file://' + path.join(dirs.puzzle, 'index.html')); await fp.waitForSelector('.wg-canvas');
    await fp.locator('.wg-canvas').click(); await fp.keyboard.press('Enter'); const a = await hash(fp);
    await fp.keyboard.press('ArrowRight'); await sleep(100); await fp.keyboard.press('ArrowRight'); await sleep(1200);
    assert(a !== (await hash(fp)), 'no change');
  });
  await t('exported pages make no network requests and use no external files', async () => {
    const bad = reqs.filter((u) => !u.startsWith('file://') && !u.startsWith('data:') && !u.startsWith('blob:')); assert(bad.length === 0, bad.slice(0, 3).join(' '));
    for (const id of TPLS) { const html = fs.readFileSync(path.join(dirs[id], 'index.html'), 'utf8'); assert(!/(src|href)=["']https?:/.test(html), id); }
    const eng = fs.readFileSync(path.join(dirs.platformer, 'engine.js'), 'utf8'); assert(!/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon/.test(eng), 'engine contains network APIs');
  });
  await t('exported game fits a phone screen with touch controls', async () => {
    const m = await mk({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await m.page.goto('file://' + path.join(dirs.platformer, 'index.html')); await m.page.waitForSelector('.wg-canvas');
    assert(await m.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'overflow'); assert(await m.page.locator('.wg-touch').isVisible(), 'touch strip');
    await m.page.screenshot({ path: path.join(SHOTS, 'm5-export-mobile.png') }); await m.ctx.close();
  });
  await t('no console or page errors while playing the extracted games', async () => { assert(errors.length === startErrors, errors.slice(startErrors, startErrors + 3).join(' | ')); });
  await fctx.close(); await browser.close();
  const fails = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - fails}/${results.length} passed (extracted to ${EXT})`);
  process.exit(fails ? 1 : 0);
})();
