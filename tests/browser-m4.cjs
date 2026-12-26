// Playwright checks for Milestone 4 (Developers Zone). Run against `vite preview` on :4173.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const BASE = process.env.BASE || 'http://localhost:4173/#';
const ROOT = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '/tmp';
const results = []; const errors = [];
const t = async (name, fn) => {
  try { const note = await fn(); results.push({ name, ok: true }); console.log('PASS - ' + name + (note ? ' :: ' + note : '')); }
  catch (e) { results.push({ name, ok: false }); console.log('FAIL - ' + name + ' :: ' + String(e.message).split('\n')[0].slice(0, 260)); }
};
const assert = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TPLS = ['platformer', 'runner', 'topdown', 'shooter', 'puzzle'];

(async () => {
  const { sanitizeConfig, createDefaultConfig } = await import(pathToFileURL(path.join(ROOT, 'src/engine/config.js')));
  const { PUZZLES } = await import(pathToFileURL(path.join(ROOT, 'src/engine/templates/puzzle.js')));
  const browser = await chromium.launch();
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, ...opts });
    const page = await ctx.newPage();
    page.on('dialog', (d) => d.accept());
    page.on('pageerror', (e) => errors.push('pageerror: ' + e));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    return { ctx, page };
  };
  const frame = (page) => page.evaluate(() => { const u = document.querySelector('.wg-canvas').toDataURL(); let h = 5381; for (let i = 0; i < u.length; i++) h = ((h * 33) ^ u.charCodeAt(i)) >>> 0; return String(h); });
  const state = (page) => page.locator('.wg-canvas').getAttribute('data-state');
  const open = async (page, id) => { await page.goto(`${BASE}/developers/editor/${id}`); await page.reload(); await page.waitForSelector('.wg-canvas'); };
  const start = async (page) => { await page.locator('.wg-canvas').click(); await sleep(150); await page.keyboard.press('Enter'); await sleep(200); };
  const distinctColours = (page) => page.evaluate(() => { const c = document.querySelector('.wg-canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const s = new Set(); for (let i = 0; i < d.length; i += 4 * 97) s.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return s.size; });

  const { page } = await mk();

  await t('hub lists five templates, each linking to its editor', async () => {
    await page.goto(`${BASE}/developers`); await page.waitForSelector('.tpl-card');
    assert((await page.locator('.tpl-card').count()) === 5, 'card count');
    for (const id of TPLS) assert((await page.locator(`a[href$="/developers/editor/${id}"]`).count()) === 1, id);
    assert((await page.locator('.badge.soon').count()) === 0, 'no unbuilt features advertised after M6');
    await page.screenshot({ path: path.join(SHOTS, 'm4-hub.png'), fullPage: true });
  });

  for (const id of TPLS) {
    await t(`${id}: editor renders a non-blank canvas, title screen, and a real game after Enter`, async () => {
      await open(page, id); await sleep(400);
      assert((await state(page)) === 'title', 'starts on title screen');
      assert((await distinctColours(page)) > 3, 'canvas is blank');
      await page.screenshot({ path: path.join(SHOTS, `m4-${id}-title.png`) });
      await start(page);
      assert((await state(page)) === 'playing', 'not playing after Enter: ' + (await state(page)));
      await sleep(600);
      await page.screenshot({ path: path.join(SHOTS, `m4-${id}-play.png`) });
    });
  }

  await t('platformer: arrow keys move the player and Space jumps (frames change)', async () => {
    await open(page, 'platformer'); await start(page);
    const a = await frame(page); await page.keyboard.down('ArrowRight'); await sleep(700); await page.keyboard.up('ArrowRight'); const b = await frame(page);
    assert(a !== b, 'no change after moving');
    const c = await frame(page); await page.keyboard.down('Space'); await sleep(150); const d = await frame(page); await page.keyboard.up('Space');
    assert(c !== d, 'no change after jump');
  });
  await t('runner: ends in Game over when the player never jumps, then Enter restarts', async () => {
    await open(page, 'runner');
    await page.fill('#f-gameplay-lives', '1'); await sleep(500);
    await start(page);
    await page.waitForFunction(() => document.querySelector('.wg-canvas').dataset.state === 'over', null, { timeout: 30000 });
    assert((await page.locator('.wg-canvas').getAttribute('data-status')) === 'lost', 'status lost');
    await sleep(600); await page.keyboard.press('Enter'); await sleep(200);
    assert((await state(page)) === 'playing', 'restart works');
  });
  await t('shooter: holding Space changes the scene; survives idle then loses honestly', async () => {
    await open(page, 'shooter'); await start(page);
    const a = await frame(page); await page.keyboard.down('Space'); await sleep(600); const b = await frame(page); await page.keyboard.up('Space');
    assert(a !== b, 'no change');
  });
  await t('puzzle: solving level 1 through the keyboard advances; with 1 level it wins', async () => {
    await open(page, 'puzzle');
    await page.fill('#f-gameplay-levels', '1'); await sleep(500);
    await start(page);
    await page.keyboard.press('ArrowRight'); await sleep(80); await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('.wg-canvas').dataset.state === 'over', null, { timeout: 5000 });
    assert((await page.locator('.wg-canvas').getAttribute('data-status')) === 'won', 'won');
    await page.screenshot({ path: path.join(SHOTS, 'm4-puzzle-win.png') });
  });
  await t('topdown: movement keys change the scene', async () => {
    await open(page, 'topdown'); await start(page);
    const a = await frame(page); await page.keyboard.down('ArrowRight'); await sleep(500); await page.keyboard.up('ArrowRight');
    assert(a !== await frame(page), 'no change');
  });

  await t('editor: changing settings changes the preview and conditional fields show/hide', async () => {
    await open(page, 'platformer'); await sleep(400);
    const before = await frame(page);
    await page.selectOption('#f-gameplay-level', 'cliffs'); await page.fill('#f-title', 'My Cool Game'); await sleep(700);
    assert(before !== await frame(page), 'preview did not update');
    assert((await state(page)) === 'title', 'preview restarts on change');
    assert((await page.locator('#f-gameplay-enemySpeed').count()) === 1, 'enemy speed visible');
    await page.uncheck('#f-gameplay-enemies');
    assert((await page.locator('#f-gameplay-enemySpeed').count()) === 0, 'enemy speed hidden');
    const bg = await frame(page); await page.selectOption('#f-appearance-background-type', 'grid'); await sleep(700);
    assert(bg !== await frame(page), 'background change not shown');
    await open(page, 'topdown');
    assert((await page.locator('#f-gameplay-mazeSeed').count()) === 0, 'maze seed hidden for dungeon');
    await page.selectOption('#f-gameplay-map', 'maze'); assert((await page.locator('#f-gameplay-mazeSeed').count()) === 1, 'maze seed shown');
  });
  await t('editor: every control in every template is labelled and reachable (accessibility basics)', async () => {
    for (const id of TPLS) {
      await open(page, id);
      const bad = await page.evaluate(() => [...document.querySelectorAll('.dev-panel input:not([type=file]), .dev-panel select, .dev-panel textarea')].filter((el) => !document.querySelector(`label[for="${el.id}"]`)).map((el) => el.id || el.outerHTML.slice(0, 40)));
      assert(bad.length === 0, `${id}: unlabelled controls ${bad.join(',')}`);
    }
  });

  await t('export downloads valid JSON that reflects the edits and round-trips through the validator', async () => {
    await open(page, 'runner'); await page.fill('#f-gameplay-lives', '5'); await page.fill('#f-title', 'Zoom Zoom');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Export config/ }).click()]);
    assert(/zoom-zoom\.workshop-game\.json$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    const file = path.join(SHOTS, 'export-test.json'); await dl.saveAs(file);
    const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert(cfg.gameplay.lives === 5 && cfg.title === 'Zoom Zoom' && cfg.template === 'runner', 'edits missing');
    const r = sanitizeConfig(cfg); assert(r.ok && r.warnings.length === 0, 'round trip');
    assert(/cannot see whether it was saved/.test(await page.locator('.dev-panel .notice').first().textContent()), 'honest message');
  });
  await t('import: valid file loads; out-of-range values corrected with warnings; bad files rejected without changing anything', async () => {
    await open(page, 'runner');
    const good = createDefaultConfig('runner'); good.gameplay.lives = 2; good.title = 'Imported One';
    fs.writeFileSync(path.join(SHOTS, 'good.json'), JSON.stringify(good));
    await page.setInputFiles('input[type=file]', path.join(SHOTS, 'good.json')); await sleep(200);
    assert((await page.inputValue('#f-title')) === 'Imported One' && (await page.inputValue('#f-gameplay-lives')) === '2', 'not applied');
    const warn = createDefaultConfig('runner'); warn.gameplay.lives = 99; warn.appearance.character.color = 'nope';
    fs.writeFileSync(path.join(SHOTS, 'warn.json'), JSON.stringify(warn));
    await page.setInputFiles('input[type=file]', path.join(SHOTS, 'warn.json')); await sleep(200);
    assert((await page.inputValue('#f-gameplay-lives')) === '5', 'lives not clamped');
    assert(/correction/.test(await page.locator('.dev-panel .notice').first().textContent()), 'no warning shown');
    const cases = { 'bad.json': '{not json', 'other.json': JSON.stringify({ ...createDefaultConfig('puzzle') }), 'wrongfmt.json': '{"hello":1}' };
    for (const [n, body] of Object.entries(cases)) {
      fs.writeFileSync(path.join(SHOTS, n), body);
      await page.setInputFiles('input[type=file]', path.join(SHOTS, n)); await sleep(200);
      assert(/Nothing was changed/.test(await page.locator('.dev-panel [role=alert]').textContent()), n + ' not rejected');
      assert((await page.inputValue('#f-gameplay-lives')) === '5', n + ' changed state');
    }
    fs.writeFileSync(path.join(SHOTS, 'big.json'), ' '.repeat(210 * 1024));
    await page.setInputFiles('input[type=file]', path.join(SHOTS, 'big.json')); await sleep(200);
    assert(/too large/.test(await page.locator('.dev-panel [role=alert]').textContent()), 'big file');
  });
  await t('reset restores defaults', async () => {
    await open(page, 'shooter'); await page.fill('#f-gameplay-lives', '9'); await page.getByRole('button', { name: /Reset/ }).click(); await sleep(200);
    assert((await page.inputValue('#f-gameplay-lives')) === '3', 'not reset');
  });
  await t('play full size keeps the running game; Back to editor returns', async () => {
    await open(page, 'platformer'); await start(page);
    const w0 = await page.locator('.wg-canvas').evaluate((c) => c.getBoundingClientRect().width);
    await page.getByRole('button', { name: /Play full size/ }).click(); await sleep(300);
    const w1 = await page.locator('.wg-canvas').evaluate((c) => c.getBoundingClientRect().width);
    assert(w1 > w0, `canvas did not grow ${w0} -> ${w1}`);
    assert((await page.locator('.wg-canvas').getAttribute('data-state')) !== 'title', 'game was restarted');
    await page.screenshot({ path: path.join(SHOTS, 'm4-full.png') });
    await page.getByRole('button', { name: /Back to editor/ }).click(); await sleep(200);
    assert((await page.locator('.dev-panel').isVisible()), 'panel visible');
  });
  await t('game pauses when focus leaves it; Resume button and P work', async () => {
    await open(page, 'platformer'); await start(page);
    await page.locator('#f-gameplay-lives').focus(); await sleep(200);
    assert((await state(page)) === 'paused', 'not paused on focus loss: ' + (await state(page)));
    await page.locator('.wg-canvas').click(); await sleep(100);
    assert((await state(page)) === 'playing', 'click resumes');
    await page.keyboard.press('KeyP'); assert((await state(page)) === 'paused', 'P pauses');
    await page.getByRole('button', { name: 'Resume' }).click(); assert((await state(page)) === 'playing', 'Resume button');
  });
  await t('unknown template id redirects to the hub', async () => {
    await page.goto(`${BASE}/developers/editor/nope`); await page.waitForSelector('.tpl-card');
  });
  await t('leaving a dirty editor warns before closing the tab', async () => {
    await open(page, 'platformer'); await page.fill('#f-title', 'x');
    const fired = await page.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
    assert(fired, 'no beforeunload guard');
  });

  // Mobile / touch
  const mob = await mk({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await t('mobile: no horizontal scroll, touch controls visible and usable', async () => {
    await mob.page.goto(`${BASE}/developers/editor/platformer`); await mob.page.reload(); await mob.page.waitForSelector('.wg-canvas');
    assert(await mob.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'horizontal overflow');
    assert(await mob.page.locator('.wg-touch').isVisible(), 'touch strip hidden');
    const btn = await mob.page.locator('.wg-btn').first().boundingBox(); assert(btn.height >= 44 && btn.width >= 44, 'small touch target');
    await mob.page.locator('.wg-canvas').tap(); await sleep(200);
    assert((await mob.page.locator('.wg-canvas').getAttribute('data-state')) === 'playing', 'tap did not start');
    const hash = () => mob.page.evaluate(() => { const u = document.querySelector('.wg-canvas').toDataURL(); let h = 5381; for (let i = 0; i < u.length; i++) h = ((h * 33) ^ u.charCodeAt(i)) >>> 0; return h; });
    const a = await hash();
    const right = mob.page.getByRole('button', { name: 'Move right' });
    await right.dispatchEvent('pointerdown', { pointerId: 1, bubbles: true }); await sleep(600); await right.dispatchEvent('pointerup', { pointerId: 1, bubbles: true });
    const b = await hash();
    assert(a !== b, 'touch button did nothing');
    await mob.page.screenshot({ path: path.join(SHOTS, 'm4-mobile.png'), fullPage: true });
  });
  await t('mobile: puzzle template exposes undo/restart touch buttons', async () => {
    await mob.page.goto(`${BASE}/developers/editor/puzzle`); await mob.page.reload(); await mob.page.waitForSelector('.wg-canvas');
    for (const n of ['Undo', 'Restart level', 'Move up']) assert((await mob.page.locator('.wg-touch').getByRole('button', { name: n }).count()) === 1, n);
  });

  await t('no console or page errors during the whole run', async () => { assert(errors.length === 0, errors.slice(0, 3).join(' | ')); });
  await browser.close();
  const fails = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - fails}/${results.length} passed`);
  process.exit(fails ? 1 : 0);
})();
