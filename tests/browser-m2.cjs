// Playwright checks for Milestone 2. Run: npm run build && npx vite preview --port 4173, then node tests/browser-m2.cjs
const { chromium } = require('playwright');
const path = require('path');
const { pathToFileURL } = require('url');
const BASE = process.env.BASE || 'http://localhost:4173/#';
const ROOT = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '/tmp';
const results = [];
const errors = [];
const t = async (name, fn) => {
  try { const note = await fn(); results.push({ name, ok: true }); console.log('PASS - ' + name + (note ? ' :: ' + note : '')); }
  catch (e) { results.push({ name, ok: false }); console.log('FAIL - ' + name + ' :: ' + String(e.message).split('\n')[0].slice(0, 200)); }
};
const assert = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch();
  const ms = await import(pathToFileURL(path.join(ROOT, 'src/games/logic/minesweeper.js')));
  const mem = await import(pathToFileURL(path.join(ROOT, 'src/games/logic/memory.js')));
  const mk = async (opts = {}, fixedRandom = false) => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 }, ...opts });
    if (fixedRandom) await ctx.addInitScript(() => { Math.random = () => 0.5; });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push('pageerror: ' + e));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    return { ctx, page };
  };
  const hud = async (page) => Object.fromEntries(await page.$$eval('.hud > div', (ds) => ds.map((d) => [d.querySelector('dt').textContent, d.querySelector('dd').textContent])));
  const overlayText = async (page) => (await page.locator('.overlay').first().textContent({ timeout: 1000 }).catch(() => '')) || '';
  const waitOverlay = async (page, re, timeout = 15000) => { const end = Date.now() + timeout; while (Date.now() < end) { const t = await overlayText(page); if (re.test(t)) return t; await sleep(100); } throw new Error('overlay ' + re + ' never appeared; last: ' + (await overlayText(page))); };

  // ---------- Arcade ----------
  {
    const { ctx, page } = await mk();
    await page.goto(BASE + '/bored'); await page.waitForSelector('h1');
    await t('Arcade lists all 6 required games', async () => {
      const names = await page.$$eval('section[aria-labelledby="all-h"] .game-card h3', (h) => h.map((x) => x.textContent));
      assert(names.length === 6, 'count ' + names.length);
      for (const n of ['Snake', '2048', 'Tic-Tac-Toe', 'Minesweeper', 'Memory Match', 'Breakout']) assert(names.includes(n), 'missing ' + n);
    });
    await t('Arcade empty states (recent, favourites, scores) are honest on a fresh profile', async () => {
      assert((await page.textContent('section[aria-labelledby="recent-h"]')).includes('Nothing played yet'));
      assert((await page.textContent('section[aria-labelledby="hs-h"]')).includes('No scores yet'));
      await page.getByRole('button', { name: 'Favourites', exact: true }).click();
      assert((await page.textContent('section[aria-labelledby="all-h"]')).includes('No favourites yet'));
      await page.getByRole('button', { name: 'All', exact: true }).click();
    });
    await t('Category filter narrows games (Puzzle = 3)', async () => {
      await page.getByRole('button', { name: 'Puzzle', exact: true }).click();
      assert((await page.locator('section[aria-labelledby="all-h"] .game-card').count()) === 3);
      await page.getByRole('button', { name: 'All', exact: true }).click();
    });
    await t('Favourite toggle works and persists after refresh', async () => {
      const sec = page.locator('section[aria-labelledby="all-h"]');
      await sec.getByRole('button', { name: 'Add Snake to favourites' }).click();
      await page.reload(); await page.waitForSelector('h1');
      await page.getByRole('button', { name: 'Favourites', exact: true }).click();
      const names = await page.$$eval('section[aria-labelledby="all-h"] .game-card h3', (h) => h.map((x) => x.textContent));
      assert(names.length === 1 && names[0] === 'Snake', JSON.stringify(names));
    });
    await t('Random Quick Play opens a real, playable game (x8)', async () => {
      const seen = new Set();
      for (let i = 0; i < 8; i++) {
        await page.goto(BASE + '/bored'); await page.waitForSelector('h1');
        await page.getByRole('button', { name: /Random Quick Play/ }).click();
        await page.waitForSelector('.game-wrap .game-body', { timeout: 5000 });
        const url = page.url(); assert(/#\/bored\/[a-z0-9]+$/.test(url), url);
        seen.add(url.split('/').pop());
      }
      return 'games seen: ' + [...seen].join(',');
    });
    await t('Unknown game id shows a not-found message', async () => {
      await page.goto(BASE + '/bored/nope'); await page.waitForSelector('h1');
      assert((await page.textContent('h1')).includes('Game not found'));
    });
    await ctx.close();
  }

  // ---------- Snake ----------
  {
    const { ctx, page } = await mk({}, true);
    await page.goto(BASE + '/bored/snake'); await page.waitForSelector('canvas');
    await t('Snake: ready overlay, starts on arrow key', async () => {
      assert(/Ready/.test(await overlayText(page)));
      await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowRight');
      await sleep(250); assert((await page.locator('.overlay').count()) === 0, 'overlay still shown');
    });
    await t('Snake: eats food (fixed-RNG food at a known cell) and scores 10', async () => {
      const end = Date.now() + 4000;
      while (Date.now() < end && (await hud(page)).Score === '0') await sleep(100);
      assert((await hud(page)).Score === '10', JSON.stringify(await hud(page)));
      assert((await hud(page)).Length === '4');
    });
    await t('Snake: pause (Space) and resume', async () => {
      await page.keyboard.press('ArrowDown'); await sleep(30);
      await page.keyboard.press(' ');
      assert(/Paused/.test(await overlayText(page)));
      await page.keyboard.press(' ');
      await sleep(150); assert((await page.locator('.overlay').count()) === 0);
    });
    await t('Snake: game over on wall; score saved as high score; Play again restarts', async () => {
      await waitOverlay(page, /Game over/, 8000);
      assert(/New best/.test(await overlayText(page)), await overlayText(page));
      await page.getByRole('button', { name: 'Play again' }).click();
      await sleep(100); assert(/Ready/.test(await overlayText(page)));
      assert((await hud(page)).Score === '0'); assert((await hud(page)).Best === '10', JSON.stringify(await hud(page)));
    });
    await t('Snake: high score visible in arcade table after refresh', async () => {
      await page.goto(BASE + '/bored'); await page.reload(); await page.waitForSelector('.scores-table');
      const row = await page.locator('.scores-table tbody tr', { hasText: 'Snake' }).first().textContent();
      assert(/Medium/.test(row) && /10/.test(row), row);
      assert((await page.textContent('section[aria-labelledby="recent-h"]')).includes('Snake'));
    });
    await t('Snake: difficulty change persists after refresh', async () => {
      await page.goto(BASE + '/bored/snake'); await page.waitForSelector('canvas');
      await page.selectOption('#diff', 'hard'); await page.reload(); await page.waitForSelector('canvas');
      assert((await page.inputValue('#diff')) === 'hard');
    });
    await t('Snake: Restart button resets a started game', async () => {
      await page.keyboard.press('ArrowUp'); await sleep(200);
      await page.getByRole('button', { name: /Restart/ }).click(); await sleep(100);
      assert(/Ready/.test(await overlayText(page)));
    });
    await ctx.close();
  }

  // ---------- 2048 ----------
  {
    const { ctx, page } = await mk();
    await page.goto(BASE + '/bored/2048'); await page.waitForSelector('.g2048');
    const tiles = () => page.$$eval('.tile2048', (t) => t.map((x) => x.textContent));
    await t('2048: starts with exactly 2 tiles', async () => { assert((await tiles()).filter(Boolean).length === 2); });
    await t('2048: keys move tiles and score increases over a long game', async () => {
      const keys = ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'];
      let over = false;
      for (let i = 0; i < 1500 && !over; i++) { await page.keyboard.press(keys[i % 4]); if (i % 25 === 0) over = /No moves left/.test(await overlayText(page)); }
      const h = await hud(page); assert(Number(h.Score) > 0, 'score ' + h.Score);
      return 'score ' + h.Score + ', ended=' + over;
    });
    await t('2048: game-over overlay appears and best score is saved', async () => {
      const keys = ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'];
      for (let i = 0; i < 4000 && !/No moves left/.test(await overlayText(page)); i++) await page.keyboard.press(keys[i % 4]);
      const h = await hud(page);
      assert(/No moves left/.test(await overlayText(page)));
      assert(h.Best === h.Score && Number(h.Best) > 0, JSON.stringify(h));
      await page.reload(); await page.waitForSelector('.g2048');
      assert((await hud(page)).Best === h.Best, 'best not persisted');
    });
    await t('2048: New game restarts with a fresh board and score 0', async () => {
      await page.getByRole('button', { name: /Restart/ }).click(); await sleep(100);
      assert((await tiles()).filter(Boolean).length === 2); assert((await hud(page)).Score === '0');
    });
    await ctx.close();
  }

  // ---------- Tic-Tac-Toe ----------
  {
    const { ctx, page } = await mk();
    await page.goto(BASE + '/bored/tictactoe'); await page.waitForSelector('.ttt');
    const status = () => page.textContent('.ttt-status');
    const empties = async () => page.$$eval('.ttt-cell', (c) => c.map((x, i) => (x.textContent ? -1 : i)).filter((i) => i >= 0));
    await t('Tic-Tac-Toe: Hard AI never loses across 6 random-play games; stats recorded', async () => {
      await page.selectOption('#diff', 'hard');
      for (let g = 0; g < 6; g++) {
        for (let step = 0; step < 6; step++) {
          if (/win|draw/i.test(await status())) break;
          await page.waitForFunction(() => /Your turn/.test(document.querySelector('.ttt-status').textContent) || /win|draw/i.test(document.querySelector('.ttt-status').textContent), null, { timeout: 4000 });
          if (/win|draw/i.test(await status())) break;
          const e = await empties(); await page.locator('.ttt-cell').nth(e[Math.floor(Math.random() * e.length)]).click();
        }
        await page.waitForFunction(() => /win|draw/i.test(document.querySelector('.ttt-status').textContent), null, { timeout: 5000 });
        assert(!/You win/.test(await status()), 'human beat the hard AI: ' + (await status()));
        await page.getByRole('button', { name: 'Play again' }).click(); await page.waitForSelector('.ttt');
      }
      const h = await hud(page); assert(Number(h.Wins) === 0 && Number(h.Losses) + Number(h.Draws) === 6, JSON.stringify(h));
      return JSON.stringify(h);
    });
    await t('Tic-Tac-Toe: stats persist after refresh', async () => {
      await page.reload(); await page.waitForSelector('.ttt');
      const h = await hud(page); assert(Number(h.Losses) + Number(h.Draws) === 6, JSON.stringify(h));
    });
    await t('Tic-Tac-Toe: Easy AI can be beaten (a win is recorded)', async () => {
      await page.selectOption('#diff', 'easy');
      let won = false;
      for (let g = 0; g < 60 && !won; g++) {
        for (let step = 0; step < 6; step++) {
          await page.waitForFunction(() => /Your turn|win|draw/i.test(document.querySelector('.ttt-status').textContent), null, { timeout: 4000 });
          if (/win|draw/i.test(await status())) break;
          const e = await empties(); await page.locator('.ttt-cell').nth(e[Math.floor(Math.random() * e.length)]).click();
        }
        await page.waitForFunction(() => /win|draw/i.test(document.querySelector('.ttt-status').textContent), null, { timeout: 5000 });
        won = /You win/.test(await status());
        if (!won) { await page.getByRole('button', { name: 'Play again' }).click(); await page.waitForSelector('.ttt'); }
      }
      assert(won, 'never won vs easy in 60 games');
      for (let i = 0; i < 20 && !(Number((await hud(page)).Wins) >= 1); i++) await sleep(100); // stats render just after the status line
      assert(Number((await hud(page)).Wins) >= 1, 'win not recorded in stats');
      assert((await page.locator('.ttt-cell.win').count()) === 3, 'winning line not highlighted');
    });
    await t('Tic-Tac-Toe: two-player mode alternates and detects an X win; number keys work', async () => {
      await page.selectOption('#diff', 'two');
      await page.keyboard.press('1'); await page.keyboard.press('4'); await page.keyboard.press('2'); await page.keyboard.press('5'); await page.keyboard.press('3');
      assert(/X wins/.test(await status()), await status());
      assert((await page.locator('.ttt-cell').nth(3).textContent()) === 'O');
    });
    await ctx.close();
  }

  // ---------- Minesweeper ----------
  {
    const { ctx, page } = await mk({}, true);
    await page.goto(BASE + '/bored/minesweeper'); await page.waitForSelector('.ms-grid');
    const cell = (i) => page.locator('.ms-cell').nth(i);
    await t('Minesweeper: right-click flags/unflags and mines-left updates', async () => {
      await cell(0).click({ button: 'right' });
      assert((await hud(page))['Mines left'] === '9'); assert(/flagged/.test(await cell(0).getAttribute('aria-label')));
      await cell(0).click({ button: 'right' }); assert((await hud(page))['Mines left'] === '10');
    });
    await t('Minesweeper: flagged square cannot be revealed', async () => {
      await cell(0).click({ button: 'right' }); await cell(0).click();
      assert(/flagged/.test(await cell(0).getAttribute('aria-label'))); await cell(0).click({ button: 'right' });
    });
    await t('Minesweeper: keyboard (arrows move focus, F flags, Space reveals)', async () => {
      await cell(0).focus(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown');
      assert((await page.evaluate(() => [...document.querySelectorAll('.ms-cell')].indexOf(document.activeElement))) === 9, 'focus not on cell 9');
      await page.keyboard.press('f'); assert(/flagged/.test(await cell(9).getAttribute('aria-label')));
      await page.keyboard.press('f');
    });
    // Deterministic mine layout: Math.random is fixed, so the same logic module predicts the board.
    const first = 27;
    const full = ms.reveal(ms.createBoard(ms.LEVELS.easy), first, () => 0.5);
    await t('Minesweeper: first click is safe and opens an area', async () => {
      await cell(first).click();
      const open = await page.locator('.ms-cell.open').count(); assert(open >= 1 && !full.cells[first].mine);
      assert((await page.locator('.ms-cell.boom').count()) === 0);
    });
    await t('Minesweeper: clearing every safe square wins, shows time, saves best time', async () => {
      for (let i = 0; i < full.cells.length; i++) {
        if (full.cells[i].mine) continue;
        if (!/open/.test(await cell(i).getAttribute('class'))) await cell(i).click();
      }
      await waitOverlay(page, /Field cleared/, 4000);
      assert(/Time/.test(await overlayText(page)));
      const h = await hud(page); assert(h.Best !== '—', JSON.stringify(h));
    });
    await t('Minesweeper: Play again gives a fresh board', async () => {
      await page.getByRole('button', { name: 'Play again' }).click(); await sleep(100);
      assert((await page.locator('.ms-cell.open').count()) === 0); assert((await hud(page))['Mines left'] === '10');
    });
    await t('Minesweeper: hitting a mine loses and reveals mines', async () => {
      await cell(first).click();
      const mineIdx = full.cells.findIndex((c) => c.mine);
      await cell(mineIdx).click();
      await waitOverlay(page, /Boom/, 3000);
      assert((await page.locator('.ms-cell.boom').count()) === 1);
      assert((await page.locator('.ms-cell.mine').count()) >= 1);
    });
    await t('Minesweeper: Medium and Hard boards have correct size', async () => {
      await page.selectOption('#diff', 'medium'); assert((await page.locator('.ms-cell').count()) === 144);
      await page.selectOption('#diff', 'hard'); assert((await page.locator('.ms-cell').count()) === 256);
      assert((await hud(page))['Mines left'] === '40');
    });
    await ctx.close();
  }

  // ---------- Memory ----------
  {
    const { ctx, page } = await mk({}, true);
    await page.goto(BASE + '/bored/memory'); await page.waitForSelector('.mem-grid');
    const deck = mem.createMemory(6, () => 0.5).cards.map((c) => c.symbol);
    const card = (i) => page.locator('.mem-card').nth(i);
    await t('Memory: 12 cards for Easy; mismatch flips back after a moment', async () => {
      assert((await page.locator('.mem-card').count()) === 12);
      const a = 0, b = deck.findIndex((s) => s !== deck[0]);
      await card(a).click(); await card(b).click();
      assert(/symbol/.test(await card(a).getAttribute('aria-label')) && /symbol/.test(await card(b).getAttribute('aria-label')));
      const c = deck.findIndex((s, i) => i !== a && i !== b); await card(c).click();
      assert(/face down/.test(await card(c).getAttribute('aria-label')), 'third card should be blocked while mismatch shows');
      await sleep(1100);
      assert(/face down/.test(await card(a).getAttribute('aria-label'))); assert((await hud(page)).Moves === '1');
    });
    await t('Memory: matching all pairs wins; moves counted; best saved', async () => {
      for (let s = 0; s < 6; s++) { const idx = deck.map((v, i) => (v === s ? i : -1)).filter((i) => i >= 0); await card(idx[0]).click(); await card(idx[1]).click(); }
      await waitOverlay(page, /All pairs found/, 3000);
      let h = await hud(page);
      for (let i = 0; i < 20 && h.Best !== '7'; i++) { await sleep(100); h = await hud(page); } // best score is rendered a moment after the overlay
      assert(h.Moves === '7' && h.Pairs === '6/6' && h.Best === '7', JSON.stringify(h));
    });
    await t('Memory: Medium has 16 cards and Hard has 24', async () => {
      await page.selectOption('#diff', 'medium'); assert((await page.locator('.mem-card').count()) === 16);
      await page.selectOption('#diff', 'hard'); assert((await page.locator('.mem-card').count()) === 24);
    });
    await ctx.close();
  }

  // ---------- Breakout ----------
  {
    const { ctx, page } = await mk();
    await page.goto(BASE + '/bored/breakout'); await page.waitForSelector('canvas');
    await t('Breakout: Space launches; P pauses and resumes', async () => {
      assert(/Ready/.test(await overlayText(page)));
      await page.keyboard.press(' '); await sleep(200); assert((await page.locator('.overlay').count()) === 0);
      await page.keyboard.press('p'); assert(/Paused/.test(await overlayText(page)));
      await page.locator('.overlay').getByRole('button', { name: 'Resume' }).click(); await sleep(100); assert((await page.locator('.overlay').count()) === 0);
    });
    await t('Breakout: after clicking the toolbar Pause/Resume with the mouse, Space still reaches the game', async () => {
      await page.keyboard.press('p'); assert(/Paused/.test(await overlayText(page)));
      await page.locator('.game-toolbar').getByRole('button', { name: /Resume/ }).click(); await sleep(100);
      assert((await page.locator('.overlay').count()) === 0, 'toolbar resume failed');
      await page.keyboard.press('p'); assert(/Paused/.test(await overlayText(page)), 'P no longer reaches the game after toolbar click');
      await page.keyboard.press('p'); await sleep(100);
    });
    await t('Breakout: missing the ball costs lives and ends in Game over', async () => {
      await page.keyboard.down('ArrowLeft');
      const end = Date.now() + 40000; let lives = '3';
      while (Date.now() < end) {
        const txt = await overlayText(page);
        if (/Game over/.test(txt)) break;
        if (/Ball lost/.test(txt)) { await page.keyboard.press(' '); }
        lives = (await hud(page)).Lives; await sleep(150);
      }
      await page.keyboard.up('ArrowLeft');
      assert(/Game over/.test(await overlayText(page)), 'never reached game over; lives ' + lives);
      assert((await hud(page)).Lives === '0');
    });
    await t('Breakout: Play again resets lives and score', async () => {
      await page.getByRole('button', { name: 'Play again' }).click(); await sleep(150);
      const h = await hud(page); assert(h.Lives === '3' && h.Score === '0', JSON.stringify(h));
    });
    await t('Breakout: dragging the mouse and tapping launches the ball (pointer path)', async () => {
      const box = await page.locator('canvas').boundingBox();
      await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.8); await page.mouse.down(); await page.mouse.up();
      await sleep(250); assert((await page.locator('.overlay').count()) === 0, 'ball did not launch from pointer');
    });
    await ctx.close();
  }

  // ---------- Fullscreen ----------
  {
    const { ctx, page } = await mk();
    await page.goto(BASE + '/bored/minesweeper'); await page.waitForSelector('.ms-grid');
    await t('Fullscreen button enters and exits fullscreen (Chromium)', async () => {
      const btn = page.getByRole('button', { name: /Fullscreen/ });
      if (!(await btn.count())) return 'button hidden: fullscreen unsupported here';
      await btn.click(); await sleep(400);
      assert(await page.evaluate(() => !!document.fullscreenElement), 'not fullscreen');
      await page.getByRole('button', { name: /Exit fullscreen/ }).click(); await sleep(400);
      assert(await page.evaluate(() => !document.fullscreenElement), 'did not exit');
    });
    await ctx.close();
  }

  // ---------- Mobile / touch ----------
  {
    const { ctx, page } = await mk({ viewport: { width: 375, height: 760 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, true);
    for (const id of ['snake', '2048', 'tictactoe', 'minesweeper', 'memory', 'breakout']) {
      await t(`Mobile 375px: ${id} has no page-level horizontal overflow`, async () => {
        await page.goto(BASE + '/bored/' + id); await page.waitForSelector('.game-body');
        assert(!(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)));
      });
    }
    await t('Mobile 375px: arcade page has no horizontal overflow', async () => {
      await page.goto(BASE + '/bored'); await page.waitForSelector('h1');
      assert(!(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)));
    });
    await t('Mobile: Minesweeper Hard scrolls inside its own container, not the page', async () => {
      await page.goto(BASE + '/bored/minesweeper'); await page.waitForSelector('.ms-grid'); await page.selectOption('#diff', 'hard');
      assert(!(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)));
    });
    await t('Touch: Snake D-pad is visible and tapping a direction starts the game', async () => {
      await page.goto(BASE + '/bored/snake'); await page.waitForSelector('canvas');
      assert(await page.locator('.dpad').isVisible(), 'dpad hidden');
      await page.locator('.dpad-btn.up').dispatchEvent('pointerdown'); await sleep(250);
      assert((await page.locator('.overlay').count()) === 0, 'did not start');
    });
    await t('Touch: Snake swipe (synthetic pointer events) steers', async () => {
      await page.goto(BASE + '/bored/snake'); await page.waitForSelector('canvas');
      await page.evaluate(() => {
        const el = document.querySelector('.board-wrap'), r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
        const fire = (type, dx, dy) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: 'touch', clientX: x + dx, clientY: y + dy }));
        fire('pointerdown', 0, 0); fire('pointerup', 0, -80);
      });
      await sleep(250); assert((await page.locator('.overlay').count()) === 0, 'swipe did not start the game');
    });
    await t('Touch: 2048 swipe (synthetic pointer events) moves tiles', async () => {
      await page.goto(BASE + '/bored/2048'); await page.waitForSelector('.g2048');
      const before = await page.$$eval('.tile2048', (t) => t.map((x) => x.textContent).join());
      let changed = false;
      for (const [dx, dy] of [[-90, 0], [0, 90], [90, 0], [0, -90]]) {
        await page.evaluate(([dx, dy]) => {
          const el = document.querySelector('.board-wrap'), r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
          const fire = (type, ox, oy) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 2, pointerType: 'touch', clientX: x + ox, clientY: y + oy }));
          fire('pointerdown', 0, 0); fire('pointerup', dx, dy);
        }, [dx, dy]);
        if ((await page.$$eval('.tile2048', (t) => t.map((x) => x.textContent).join())) !== before) { changed = true; break; }
      }
      assert(changed, 'board never changed');
    });
    await t('Touch: Tic-Tac-Toe tap places X, computer replies', async () => {
      await page.goto(BASE + '/bored/tictactoe'); await page.waitForSelector('.ttt');
      await page.locator('.ttt-cell').nth(4).tap(); await sleep(900);
      const marks = await page.$$eval('.ttt-cell', (c) => c.map((x) => x.textContent).filter(Boolean));
      assert(marks.length === 2 && marks.includes('X') && marks.includes('O'), JSON.stringify(marks));
    });
    await t('Touch: Minesweeper tap reveals, flag mode tap flags, long-press flags', async () => {
      await page.goto(BASE + '/bored/minesweeper'); await page.waitForSelector('.ms-grid');
      await page.locator('.ms-cell').nth(27).tap(); assert((await page.locator('.ms-cell.open').count()) >= 1);
      await page.getByRole('button', { name: /Flag mode/ }).tap();
      const target = page.locator('.ms-cell:not(.open)').first();
      await target.tap(); assert((await page.locator('.ms-cell.flag').count()) === 1, 'flag mode tap did not flag');
      await page.getByRole('button', { name: /Flag mode/ }).tap();
      const t2 = page.locator('.ms-cell:not(.open):not(.flag)').first();
      await t2.evaluate((el) => { el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', pointerId: 3 })); });
      await sleep(650);
      assert((await page.locator('.ms-cell.flag').count()) === 2, 'long-press did not flag');
      await t2.evaluate((el) => el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch', pointerId: 3 })));
    });
    await t('Touch: Memory tap flips a card', async () => {
      await page.goto(BASE + '/bored/memory'); await page.waitForSelector('.mem-grid');
      await page.locator('.mem-card').first().tap(); assert(/symbol/.test(await page.locator('.mem-card').first().getAttribute('aria-label')));
    });
    await t('Touch: Breakout tap launches the ball', async () => {
      await page.goto(BASE + '/bored/breakout'); await page.waitForSelector('canvas');
      await page.locator('canvas').tap(); await sleep(250); assert((await page.locator('.overlay').count()) === 0);
    });
    await ctx.close();
  }

  // ---------- Themes + screenshots ----------
  {
    const { ctx, page } = await mk({}, true);
    await t('Screenshots in dark and light themes (viewed manually)', async () => {
      for (const th of ['dark', 'light']) {
        await page.goto(BASE + '/'); await page.evaluate((x) => { localStorage.setItem('workshop:prefs', JSON.stringify({ theme: x, onboardingDismissed: true })); }, th);
        await page.goto(BASE + '/bored'); await page.reload(); await page.waitForSelector('h1');
        await page.screenshot({ path: `${SHOTS}/arcade-${th}.png` });
        await page.goto(BASE + '/bored/breakout'); await page.waitForSelector('canvas'); await sleep(300);
        await page.screenshot({ path: `${SHOTS}/breakout-${th}.png` });
        await page.goto(BASE + '/bored/minesweeper'); await page.waitForSelector('.ms-grid');
        await page.locator('.ms-cell').nth(27).click(); await sleep(200);
        await page.screenshot({ path: `${SHOTS}/mines-${th}.png` });
      }
    });
    await ctx.close();
  }

  await t('No console or page errors across the whole run', async () => { assert(errors.length === 0, errors.slice(0, 3).join(' | ')); });
  await browser.close();
  const fail = results.filter((r) => !r.ok).length;
  console.log(`\nSUMMARY: ${results.length - fail}/${results.length} passed`);
  process.exit(fail ? 1 : 0);
})();
