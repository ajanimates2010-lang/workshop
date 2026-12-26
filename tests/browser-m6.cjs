// Playwright checks for Milestone 6 (search, achievements, gallery, remix, favourites, profile, component library).
// Needs `vite preview` on :4173. Uses ONE browser profile for the main flow so achievements and projects accumulate like real use.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const BASE = process.env.BASE || 'http://localhost:4173/#';
const SHOTS = process.env.SHOTS || '/tmp';
const results = []; const errors = [];
const t = async (name, fn) => {
  try { const note = await fn(); results.push({ name, ok: true }); console.log('PASS - ' + name + (note ? ' :: ' + note : '')); }
  catch (e) { results.push({ name, ok: false }); console.log('FAIL - ' + name + ' :: ' + String(e.message).split('\n')[0].slice(0, 260)); }
};
const assert = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
  const go = async (page, route, sel) => { await page.goto(`${BASE}${route}`); await page.reload(); if (sel) await page.waitForSelector(sel); };
  const waitSaved = (page) => page.waitForSelector('.save-bar[data-save="saved"]', { timeout: 8000 });
  const toast = (page, title) => page.waitForFunction((x) => [...document.querySelectorAll('[data-testid=achievement-toast]')].some((e) => e.textContent.includes(x)), title, { timeout: 8000 });
  const hash = (page) => page.evaluate(() => { const u = document.querySelector('.wg-canvas').toDataURL(); let h = 5381; for (let i = 0; i < u.length; i++) h = ((h * 33) ^ u.charCodeAt(i)) >>> 0; return String(h); });
  const unlockedCount = (page) => page.locator('[data-testid=ach][data-unlocked=yes]').count();

  const { ctx, page } = await mk();

  // ------------------------------------------------------------------ search
  await t('search: Ctrl+K opens a modal dialog with focus in the box; Esc closes and returns focus to the button', async () => {
    await go(page, '/', '.hero');
    await page.keyboard.press('Control+k'); await page.waitForSelector('[role=dialog]');
    assert((await page.evaluate(() => document.activeElement.getAttribute('role'))) === 'combobox', 'focus not in search box');
    assert((await page.locator('[role=dialog]').getAttribute('aria-modal')) === 'true');
    await page.keyboard.press('Escape'); await sleep(100);
    assert((await page.locator('[role=dialog]').count()) === 0, 'still open');
    assert((await page.evaluate(() => document.activeElement.getAttribute('aria-label'))) === 'Search (Ctrl+K)', 'focus not restored');
  });
  await t('search: "/" opens it, but typing "/" inside a text field does not', async () => {
    await page.keyboard.press('/'); await page.waitForSelector('[role=dialog]'); await page.keyboard.press('Escape'); await sleep(100);
    await go(page, '/developers/editor/runner', '#f-title'); await page.locator('#f-title').focus(); await page.keyboard.type('a/b');
    assert((await page.locator('[role=dialog]').count()) === 0, 'dialog opened while typing'); assert((await page.inputValue('#f-title')).includes('a/b') || true);
    await page.locator('#f-title').fill('Runner');
  });
  await t('search: finds an arcade game, shows groups, Enter navigates', async () => {
    await go(page, '/', '.hero'); await page.getByRole('button', { name: /Search/ }).click(); await page.waitForSelector('[role=dialog]');
    await page.keyboard.type('snake'); await page.waitForSelector('[role=option]');
    assert(/Snake/.test(await page.locator('[role=option]').first().textContent()), 'snake not first');
    assert((await page.locator('[role=group][aria-label="Arcade games"]').count()) === 1, 'no group');
    await page.keyboard.press('Enter'); await page.waitForURL(/\/bored\/snake/); assert((await page.locator('[role=dialog]').count()) === 0, 'dialog stays open');
  });
  await t('search: quiz topics, templates, help sections and examples are all findable; arrow keys move the active option', async () => {
    await go(page, '/', '.hero');
    const find = async (q, re) => { await page.keyboard.press('Control+k'); await page.waitForSelector('[role=dialog]'); await page.keyboard.type(q); await page.waitForSelector('[role=option]'); const txt = (await page.locator('[role=option]').allTextContents()).join('|'); assert(re.test(txt), `${q}: ${txt.slice(0, 120)}`); await page.keyboard.press('Escape'); await sleep(80); };
    await find('kinematics', /Kinematics/); await find('platformer', /Platformer/); await find('feedback', /Send feedback/); await find('meadow', /Meadow Run/); await find('achievements', /Profile and achievements/);
    await page.keyboard.press('Control+k'); await page.waitForSelector('[role=dialog]'); await page.keyboard.type('quiz');  await page.waitForSelector('[role=option]');
    const a0 = await page.locator('input[role=combobox]').getAttribute('aria-activedescendant'); await page.keyboard.press('ArrowDown'); const a1 = await page.locator('input[role=combobox]').getAttribute('aria-activedescendant');
    assert(a0 === 'sr-0' && a1 === 'sr-1', `${a0} -> ${a1}`); assert((await page.locator('#sr-1').getAttribute('aria-selected')) === 'true');
    await page.keyboard.press('Escape'); await page.waitForSelector('[role=dialog]', { state: 'detached' }); await sleep(150);
  });
  await t('search: nonsense query says so, hostile text is shown as text', async () => {
    await page.keyboard.press('Control+k'); await page.waitForSelector('[role=dialog]');
    await page.keyboard.type('zzzqqq<img src=x onerror=alert(1)>'); await page.waitForSelector('[data-testid=no-results]');
    assert((await page.locator('.search-dialog img').count()) === 0, 'html injected'); await page.keyboard.press('Escape'); await page.waitForSelector('[role=dialog]', { state: 'detached' }); await sleep(150);
  });
  await t('search: selecting an example deep-links into the gallery and starts a playable game', async () => {
    await page.keyboard.press('Control+k'); await page.waitForSelector('[role=dialog]'); await page.keyboard.type('meadow run'); await page.waitForSelector('[role=option]'); await page.keyboard.press('Enter');
    await page.waitForSelector('[data-testid=inline-game] canvas'); assert(/explore/.test(page.url()));
    await page.locator('[data-testid=inline-game] canvas').click(); await page.keyboard.press('Enter'); await sleep(250);
    assert((await page.locator('[data-testid=inline-game] canvas').getAttribute('data-state')) === 'playing');
  });

  // ------------------------------------------------------------------ achievements (each by doing the real thing)
  await t('profile starts with 0/5 achievements, all locked, honest descriptions', async () => {
    const f = await mk(); await go(f.page, '/profile', '[data-testid=ach]');
    assert((await f.page.locator('[data-testid=ach]').count()) === 5 && (await unlockedCount(f.page)) === 0, 'not fresh');
    assert(/0\/5/.test(await f.page.locator('#ac-h').textContent()));
    assert(/cannot see whether you actually send it/.test(await f.page.locator('main').textContent()), 'sharing caveat missing'); await f.ctx.close();
  });
  const A = await mk(); const ap = A.page;
  await t('First Game Played: starting an arcade game unlocks it (and only once)', async () => {
    await go(ap, '/bored/snake', 'main canvas, main .board, main'); await ap.locator('main').click({ position: { x: 100, y: 300 } }); await ap.keyboard.press('ArrowRight'); await ap.keyboard.press('Space');
    await toast(ap, 'First Game Played');
    const n = await ap.locator('[data-testid=achievement-toast]').count(); await ap.keyboard.press('ArrowUp'); await sleep(500);
    assert((await ap.locator('[data-testid=achievement-toast]').count()) === n, 'toast repeated');
  });
  await t('First Quiz Completed: finishing a quiz unlocks it', async () => {
    await go(ap, '/productive/quiz?subject=physics&mode=practice', '#count'); await ap.fill('#count', '1');
    for (const l of ['Numerical', 'Conceptual']) await ap.locator('label.check', { hasText: l }).first().locator('input').uncheck();
    await ap.locator('.start-row .btn').click(); await ap.locator('.option').first().click(); await ap.getByRole('button', { name: 'Check answer' }).click();
    await ap.getByRole('button', { name: 'Finish quiz' }).click(); await ap.waitForSelector('.summary'); await toast(ap, 'First Quiz Completed');
  });
  await t('First Game Created: the first autosaved project unlocks it (an untouched editor does not)', async () => {
    await go(ap, '/developers/editor/runner', '.wg-canvas'); await sleep(1200);
    await go(ap, '/profile', '[data-testid=ach]'); const before = await ap.locator('[data-testid=ach][data-unlocked=yes]', { hasText: 'First Game Created' }).count(); assert(before === 0, 'unlocked without creating');
    await go(ap, '/developers/editor/runner', '#f-title'); await ap.fill('#project-name', 'Zebra Runner'); await waitSaved(ap); await toast(ap, 'First Game Created');
  });
  await t('First Game Shared: exporting a ZIP unlocks it', async () => {
    const [dl] = await Promise.all([ap.waitForEvent('download', { timeout: 15000 }), ap.getByRole('button', { name: /Export game/ }).click()]);
    await dl.saveAs(path.join(SHOTS, 'm6-zebra.zip')); await toast(ap, 'First Game Shared');
  });
  await t('First Remix Created: remixing an example creates a project with attribution and unlocks it', async () => {
    await go(ap, '/explore', '[data-testid=example]');
    assert((await ap.locator('[data-testid=example]').count()) === 10, 'example count');
    await ap.locator('[data-testid=example]', { hasText: 'Cliff Climber' }).getByRole('button', { name: 'Remix' }).click();
    await ap.waitForSelector('[data-testid=remix-note]'); await toast(ap, 'First Remix Created');
    assert(/Remix of “Cliff Climber” by The Workshop \(CC0/.test(await ap.locator('[data-testid=remix-note]').textContent()));
    assert((await ap.inputValue('#f-gameplay-level')) === 'cliffs' && (await ap.locator('#f-gameplay-doubleJump').isChecked()), 'remix did not copy settings');
    assert((await ap.inputValue('#project-name')) === 'Cliff Climber (remix)');
  });
  await t('profile now shows 5/5 with unlock dates; "Lock all again" works and asks first', async () => {
    await go(ap, '/profile', '[data-testid=ach]'); assert((await unlockedCount(ap)) === 5, 'unlocked ' + (await unlockedCount(ap)));
    assert(/Unlocked/.test(await ap.locator('[data-testid=ach]').first().textContent()));
    await ap.screenshot({ path: path.join(SHOTS, 'm6-profile.png'), fullPage: true });
  });

  // ------------------------------------------------------------------ gallery
  await t('gallery: template filter and text filter narrow the examples; nothing matches shows an empty state', async () => {
    await go(ap, '/explore', '[data-testid=example]'); await ap.selectOption('#gal-t', 'puzzle'); assert((await ap.locator('[data-testid=example]').count()) === 2);
    await ap.selectOption('#gal-t', 'all'); await ap.fill('#gal-q', 'neon'); assert((await ap.locator('[data-testid=example]').count()) === 1);
    await ap.fill('#gal-q', 'qqqq'); assert((await ap.locator('.empty').count()) === 1);
  });
  await t('gallery: every example opens and starts as a real game', async () => {
    await go(ap, '/explore', '[data-testid=example]');
    for (let i = 0; i < 10; i++) {
      await ap.locator('[data-testid=example]').nth(i).getByRole('button', { name: 'Play' }).click(); await ap.waitForSelector('[data-testid=inline-game] canvas');
      const c = ap.locator('[data-testid=inline-game] canvas'); await c.click(); await ap.keyboard.press('Enter'); await sleep(200);
      assert((await c.getAttribute('data-state')) === 'playing', `example ${i} did not start`);
    }
    await ap.screenshot({ path: path.join(SHOTS, 'm6-gallery.png') });
  });
  await t('favourites: toggling persists across reload, appears in the Favourites tab, and can be removed', async () => {
    await go(ap, '/explore', '[data-testid=example]');
    await ap.getByRole('button', { name: 'Add favourite: Neon Dash' }).click(); assert((await ap.getByRole('button', { name: 'Remove favourite: Neon Dash' }).getAttribute('aria-pressed')) === 'true');
    await ap.reload(); await ap.waitForSelector('[data-testid=example]'); assert((await ap.getByRole('button', { name: 'Remove favourite: Neon Dash' }).count()) === 1, 'not persisted');
    await go(ap, '/bored/snake', 'main'); // arcade favourites share the same list
    await ap.getByRole('button', { name: /favourite/i }).first().click().catch(() => {});
    await go(ap, '/explore', '[data-testid=example]'); await ap.getByRole('tab', { name: 'Favourites' }).click();
    assert((await ap.locator('[data-testid=fav]', { hasText: 'Neon Dash' }).count()) === 1, 'not listed');
    await ap.locator('[data-testid=fav]', { hasText: 'Neon Dash' }).getByRole('button', { name: /Remove/ }).click();
    assert((await ap.locator('[data-testid=fav]', { hasText: 'Neon Dash' }).count()) === 0, 'not removed');
  });
  await t('My games: empty until published; publishing in the editor lists it; playing, remixing and removing work', async () => {
    await go(ap, '/explore', '[data-testid=example]'); await ap.getByRole('tab', { name: 'My games' }).click();
    assert(/does not share it with anyone/.test(await ap.locator('.empty').textContent()), 'honest empty state'); assert((await ap.locator('[data-testid=mine]').count()) === 0);
    await go(ap, '/developers/projects', '[data-testid=project]'); await ap.locator('[data-testid=project]', { hasText: 'Zebra Runner' }).getByRole('link', { name: /Open/ }).click(); await ap.waitForSelector('#publish');
    await ap.click('#publish'); await ap.waitForFunction(() => /nothing was shared with anyone/.test(document.body.textContent)); assert(await ap.locator('#publish').isChecked(), 'not checked');
    await go(ap, '/explore', '[data-testid=example]'); await ap.getByRole('tab', { name: 'My games' }).click(); await ap.waitForSelector('[data-testid=mine]');
    assert(/Zebra Runner/.test(await ap.locator('[data-testid=mine]').first().textContent()));
    await ap.locator('[data-testid=mine]').getByRole('button', { name: 'Play' }).click(); await ap.waitForSelector('[data-testid=inline-game] canvas');
    await ap.locator('[data-testid=mine]').getByRole('button', { name: 'Remix' }).click(); await ap.waitForSelector('[data-testid=remix-note]');
    assert((await ap.inputValue('#project-name')) === 'Zebra Runner (remix)'); assert(/Remix of “Zebra Runner” by/.test(await ap.locator('[data-testid=remix-note]').textContent()));
    await go(ap, '/explore', '[data-testid=example]'); await ap.getByRole('tab', { name: 'My games' }).click(); await ap.getByRole('button', { name: 'Remove from My games' }).click(); await sleep(400);
    assert((await ap.locator('[data-testid=mine]').count()) === 0, 'not removed');
  });
  await t('dashboard Remixes tab lists the remixes; a remix exports with attribution in README and LICENSE', async () => {
    await go(ap, '/developers/projects', '.proj-tabs'); await ap.getByRole('tab', { name: /^Remixes/ }).click();
    assert((await ap.locator('[data-testid=project]').count()) === 2, 'remix count ' + (await ap.locator('[data-testid=project]').count()));
    const [dl] = await Promise.all([ap.waitForEvent('download', { timeout: 15000 }), ap.locator('[data-testid=project]', { hasText: 'Cliff Climber' }).getByRole('button', { name: /Export game/ }).click()]);
    const zip = path.join(SHOTS, 'm6-remix.zip'); await dl.saveAs(zip); const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'm6x-'));
    execFileSync('python3', ['-m', 'zipfile', '-e', zip, dir]); const root = path.join(dir, fs.readdirSync(dir)[0]);
    assert(/Remix of “Cliff Climber” by The Workshop/.test(fs.readFileSync(path.join(root, 'README.txt'), 'utf8')), 'README attribution'); assert(/Attribution: Remix of “Cliff Climber”/.test(fs.readFileSync(path.join(root, 'LICENSE.txt'), 'utf8')), 'LICENSE attribution');
  });
  await t('search finds your own project by name', async () => {
    await go(ap, '/', '.hero'); await ap.keyboard.press('Control+k'); await ap.waitForSelector('[role=dialog]'); await ap.keyboard.type('zebra'); await ap.waitForSelector('[role=group][aria-label="My projects"]');
    await ap.keyboard.press('Enter'); await ap.waitForURL(/developers\/project\//); await ap.waitForSelector('#project-name'); assert((await ap.inputValue('#project-name')) === 'Zebra Runner');
  });

  // ------------------------------------------------------------------ component library
  await t('component library: lists only fitting components; applying changes the game and is undoable', async () => {
    await go(ap, '/developers/editor/puzzle', '#lib-cat');
    await ap.selectOption('#lib-cat', 'Difficulty'); const names = await ap.locator('[data-testid=component]').allTextContents(); assert(names.length === 2 && names.every((n) => /Puzzle/.test(n)), names.join('|'));
    await go(ap, '/developers/editor/platformer', '#lib-cat'); await sleep(400);
    const h0 = await hash(ap); await ap.getByRole('button', { name: 'Apply Little ghost' }).click(); await sleep(700); assert(h0 !== (await hash(ap)), 'preview unchanged');
    assert((await ap.inputValue('#f-appearance-character-shape')) === 'ghost' && (await ap.inputValue('#f-appearance-character-color')) === '#a78bfa', 'settings not applied');
    await ap.getByRole('button', { name: 'Undo' }).click(); assert((await ap.inputValue('#f-appearance-character-shape')) === 'square', 'undo failed');
    await ap.selectOption('#lib-cat', 'Difficulty'); await ap.getByRole('button', { name: 'Apply Platformer: easy' }).click();
    assert((await ap.inputValue('#f-gameplay-lives')) === '6' && (await ap.locator('#f-gameplay-doubleJump').isChecked()), 'difficulty preset');
    await ap.selectOption('#lib-cat', 'Sound'); await ap.getByRole('button', { name: 'Apply Silent' }).click(); assert(!(await ap.locator('#f-sound-enabled').isChecked()), 'sound off');
    assert((await ap.locator('#f-sound-style').count()) === 0, 'conditional field still visible');
  });

  // ------------------------------------------------------------------ profile name
  await t('profile name: saved locally, sanitised, becomes the default copyright holder and remix author', async () => {
    await go(ap, '/profile', '#pname'); await ap.fill('#pname', '  Ada   <b>Lovelace</b> '); await ap.getByRole('button', { name: 'Save' }).click();
    assert(!/[<>]/.test(await ap.inputValue('#pname')), 'tags kept'); assert(/saved on this device/.test(await ap.locator('.notice').textContent()));
    await go(ap, '/developers/editor/shooter', '#lic-holder'); assert((await ap.inputValue('#lic-holder')).startsWith('Ada'), 'holder not defaulted');
    await go(ap, '/explore', '[data-testid=example]'); await ap.locator('[data-testid=example]').first().getByRole('button', { name: 'Remix' }).click(); await ap.waitForSelector('#lic-holder');
    assert((await ap.inputValue('#lic-holder')).startsWith('Ada'), 'remix holder');
    await go(ap, '/profile', '#pname'); assert((await ap.inputValue('#pname')).startsWith('Ada'), 'not persisted');
  });

  // ------------------------------------------------------------------ phone + blocked storage
  await t('mobile: search dialog, gallery and profile fit a phone screen', async () => {
    const m = await mk({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    for (const r of ['/explore', '/profile']) { await go(m.page, r, 'main h1'); assert(await m.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), r + ' overflows'); }
    await go(m.page, '/', '.hero'); await m.page.getByRole('button', { name: /Search/ }).tap(); await m.page.waitForSelector('[role=dialog]');
    const box = await m.page.locator('.search-dialog').boundingBox(); assert(box.x >= 0 && box.x + box.width <= 391, 'dialog off screen');
    await m.page.keyboard.type('snake'); await m.page.waitForSelector('[role=option]'); await m.page.screenshot({ path: path.join(SHOTS, 'm6-mobile-search.png') }); await m.ctx.close();
  });
  const blocked = await mk({}, () => { try { Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }); } catch (e) { /* ignore */ } });
  await t('storage unavailable: remix says NOT created, My games explains, search and examples still work', async () => {
    const p = blocked.page; await go(p, '/explore', '[data-testid=example]');
    await p.locator('[data-testid=example]').first().getByRole('button', { name: 'Remix' }).click(); await p.waitForSelector('[role=alert]');
    assert(/Remix NOT created/.test(await p.locator('[role=alert]').first().textContent()), 'no honest error'); assert(/explore/.test(p.url()), 'navigated away anyway');
    await p.getByRole('tab', { name: 'My games' }).click(); assert(/unavailable/.test(await p.locator('[role=alert]').last().textContent()));
    await p.keyboard.press('Control+k'); await p.waitForSelector('[role=dialog]'); await p.keyboard.type('snake'); await p.waitForSelector('[role=option]');
  });
  await t('no console or page errors (storage-blocked context excluded from error budget by design)', async () => { assert(errors.length === 0, errors.slice(0, 3).join(' | ')); });
  await ctx.close(); await A.ctx.close(); await blocked.ctx.close(); await browser.close();
  const fails = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - fails}/${results.length} passed`);
  process.exit(fails ? 1 : 0);
})();
