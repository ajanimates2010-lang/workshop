// Playwright checks for Milestone 3 (Productive Zone). Run with the production build served on :4173.
const { chromium } = require('playwright');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:4173/#';
const ROOT = path.resolve(__dirname, '..');
const OUT = process.env.OUT || '/tmp';
const results = []; const errors = [];
const t = async (name, fn) => {
  try { const note = await fn(); results.push({ name, ok: true }); console.log('PASS - ' + name + (note ? ' :: ' + note : '')); }
  catch (e) { results.push({ name, ok: false }); console.log('FAIL - ' + name + ' :: ' + String(e.message).split('\n')[0].slice(0, 260)); }
};
const assert = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const { BANK, SUBJECTS } = await import(pathToFileURL(path.join(ROOT, 'src/quiz/bank/index.js')));
  const { formatNumber, answerText } = await import(pathToFileURL(path.join(ROOT, 'src/quiz/engine.js')));
  const byText = (txt) => { const q = BANK.find((b) => b.question === txt); if (!q) throw new Error('question not in bank: ' + txt.slice(0, 60)); return q; };
  const browser = await chromium.launch();
  const mk = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 }, ...opts });
    await ctx.addInitScript(() => { window.__prints = []; window.print = () => { window.__prints.push(document.body.className); window.dispatchEvent(new Event('afterprint')); }; });
    const page = await ctx.newPage();
    page.on('dialog', (d) => d.accept());
    page.on('pageerror', (e) => errors.push('pageerror: ' + e));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    return { ctx, page };
  };
  const dd = async (page, sel = '.hud') => Object.fromEntries(await page.$$eval(sel + ' > div', (ds) => ds.map((d) => [d.querySelector('dt').textContent, d.querySelector('dd').textContent])));
  const qText = async (page) => (await page.locator('.q-text').first().textContent()).replace(/^\s*\d+\.\s*/, '').trim();

  // Configure the builder through the UI.
  async function configure(page, { subject, mode, topics, difficulty, formats, count, perQ }) {
    await page.goto(`${BASE}/productive/quiz?subject=${subject || 'physics'}&mode=${mode || 'practice'}`);
    await page.reload(); // hash-only navigation keeps React state, so reload for a clean builder every time
    await page.waitForSelector('#count');
    await page.selectOption('#difficulty', difficulty || 'mixed');
    if (count !== undefined) await page.fill('#count', String(count));
    if (topics) { await page.getByRole('button', { name: 'Clear' }).click(); for (const tp of topics) await page.locator('.topic-list label.check', { hasText: tp }).first().locator('input').check(); }
    for (const [label, key] of [['Multiple choice', 'mcq'], ['Numerical', 'numerical'], ['Conceptual', 'conceptual']]) {
      const box = page.locator('label.check', { hasText: label }).first().locator('input');
      const want = formats ? formats.includes(key) : true;
      if ((await box.isChecked()) !== want) await box.setChecked(want);
    }
    if (perQ) await page.selectOption('#perq', String(perQ));
  }
  const startBtn = (page) => page.locator('.start-row .btn');
  const optionTexts = (page) => page.$$eval('.option > span:nth-of-type(2)', (s) => s.map((x) => x.textContent.trim()));

  // Answer the displayed question. correct=true gives the right answer, false a wrong one. Returns the bank question.
  async function answer(page, correct, { check = true } = {}) {
    const q = byText(await qText(page));
    if (q.options) {
      const texts = await optionTexts(page);
      const right = texts.indexOf(q.options[q.answer]);
      assert(right >= 0, 'correct option not shown');
      const pick = correct ? right : (right + 1) % texts.length;
      await page.locator('.option').nth(pick).click();
    } else {
      await page.fill('input[type=text]', correct ? formatNumber(q.answer) : '99999');
    }
    if (check) await page.getByRole('button', { name: 'Check answer' }).click();
    return q;
  }

  // =================== Hub ===================
  {
    const { ctx, page } = await mk();
    await page.goto(BASE + '/productive'); await page.waitForSelector('h1');
    await t('Hub: shows real question counts per subject (10+ each) from the bank', async () => {
      const counts = await page.$$eval('#bank-h ~ * article, section[aria-labelledby="bank-h"] article', (a) => a.map((x) => [x.querySelector('h3').textContent, Number(x.querySelector('strong').textContent.split(' ')[0])]));
      assert(counts.length === 4, JSON.stringify(counts));
      for (const [name, n] of counts) { const s = SUBJECTS.find((x) => x.title === name); assert(BANK.filter((b) => b.subject === s.id).length === n && n >= 10, name + ' ' + n); }
      return counts.map((c) => c.join('=')).join(' ');
    });
    await t('Hub: honest notice that questions are not teacher-reviewed; empty progress state', async () => {
      assert(/not\s+been reviewed by a subject teacher|have not.*reviewed/i.test(await page.textContent('section[aria-labelledby="bank-h"] .notice')) || /reviewed by a subject teacher/.test(await page.textContent('section[aria-labelledby="bank-h"]')));
      assert((await page.textContent('section[aria-labelledby="prog-h"]')).includes('No quizzes completed yet'));
    });
    await t('Hub: three start cards lead to the quiz builder (practice, challenge) and teacher page', async () => {
      await page.getByRole('link', { name: /Practice quiz/ }).click(); await page.waitForSelector('#count');
      assert(await page.locator('input[name=mode]').first().isChecked());
      await page.goto(BASE + '/productive'); await page.getByRole('link', { name: /Timed challenge/ }).click(); await page.waitForSelector('#count');
      assert(await page.locator('input[name=mode]').nth(1).isChecked() && (await page.locator('#perq').count()) === 1);
      await page.goto(BASE + '/productive'); await page.getByRole('link', { name: /Teacher worksheets/ }).click(); await page.waitForSelector('#ws-title');
    });
    await t('Home: subject tiles link into the builder with the subject preselected', async () => {
      await page.goto(BASE + '/'); await page.waitForSelector('#tools-h');
      await page.locator('section[aria-labelledby="tools-h"]').getByRole('link', { name: /Chemistry/ }).click(); await page.waitForSelector('#subject');
      assert((await page.inputValue('#subject')) === 'chemistry');
    });
    await ctx.close();
  }

  // =================== Builder & shortfall ===================
  {
    const { ctx, page } = await mk();
    await configure(page, { subject: 'physics' });
    const preview = () => page.textContent('.preview');
    await t('Builder: default preview shows settings and matching count', async () => {
      const p = await preview(); assert(/Physics/.test(p) && /6 of 6 selected/.test(p) && /Mixed/.test(p));
      assert(p.replace(/\s+/g, '').includes('Matchinginthebank' + BANK.filter((b) => b.subject === 'physics').length), p);
    });
    await t('Builder: changing subject resets topics to that subject', async () => {
      await page.selectOption('#subject', 'maths');
      assert((await page.locator('.topic-list input:checked').count()) === 6); assert(/Mathematics/.test(await preview()));
      await page.selectOption('#subject', 'physics');
    });
    await t('Builder: no topics or no formats selected -> warning and Start disabled', async () => {
      await page.getByRole('button', { name: 'Clear' }).click();
      assert(/Select at least one topic/.test(await preview())); assert(await startBtn(page).isDisabled());
      await page.getByRole('button', { name: 'Select all' }).click();
      for (const l of ['Multiple choice', 'Numerical', 'Conceptual']) await page.locator('label.check', { hasText: l }).first().locator('input').uncheck();
      assert(/Select at least one topic and one format/.test(await preview())); assert(await startBtn(page).isDisabled());
      for (const l of ['Multiple choice', 'Numerical', 'Conceptual']) await page.locator('label.check', { hasText: l }).first().locator('input').check();
    });
    await t('Builder: invalid question counts are rejected (abc, 0, 31, blank)', async () => {
      for (const v of ['abc', '0', '31', '']) { await page.fill('#count', v); assert(/Enter a whole number from 1 to 30/.test(await page.textContent('#count-err')), v); assert(await startBtn(page).isDisabled(), v); }
      await page.fill('#count', '10'); assert((await page.locator('#count-err').count()) === 0); assert(await startBtn(page).isEnabled());
    });
    await t('Shortfall: Electricity only, 10 requested -> reports exactly 3 available, never pads', async () => {
      await configure(page, { subject: 'physics', topics: ['Electricity'], count: 10 });
      const p = await preview(); assert(/Only 3 questions match, but you asked for 10/.test(p), p);
      assert(/Start practice with 3 questions/.test(await startBtn(page).textContent()));
    });
    await t('Shortfall: closest alternative is offered first (starred) and applying it gives enough questions', async () => {
      const first = page.locator('.alts .btn').filter({ hasText: '★' });
      assert((await first.count()) === 1); const label = await first.textContent();
      assert(/Include all topics \(16 available\)/.test(label), label);
      await first.click(); assert(/Matching in the bank\s*16/.test((await preview()).replace(/\s+/g, ' ')) || /16/.test(await preview()));
      assert((await page.locator('.alts').count()) === 0, 'no more shortfall');
    });
    await t('Shortfall: "Use the N available" button lowers the requested count', async () => {
      await configure(page, { subject: 'physics', topics: ['Thermal Physics'], count: 10 });
      assert(/Only 1 question match/.test(await preview()));
      await page.getByRole('button', { name: /Use the 1 available/ }).click(); assert((await page.inputValue('#count')) === '1');
    });
    await t('Shortfall: zero matches says so, offers alternatives, and Start is disabled', async () => {
      await configure(page, { subject: 'physics', topics: ['Thermal Physics'], difficulty: 'hard', count: 5 });
      assert(/No questions match these settings/.test(await preview())); assert(await startBtn(page).isDisabled());
      assert((await page.locator('.alts .btn').count()) >= 1);
    });
    await t('Starting with fewer questions than requested uses exactly the available number', async () => {
      await configure(page, { subject: 'physics', topics: ['Electricity'], count: 10 });
      await startBtn(page).click(); await page.waitForSelector('.runner');
      assert(/Question 1 of 3/.test(await page.textContent('.progress-text')));
      assert((await page.locator('.qnav-btn').count()) === 3);
    });
    await ctx.close();
  }

  // =================== Practice mode: correct / incorrect scoring, feedback, navigation, review, retry, progress ===================
  {
    const { ctx, page } = await mk();
    await configure(page, { subject: 'physics', count: 10 });
    await startBtn(page).click(); await page.waitForSelector('.runner');
    const planned = [true, true, true, true, true, true, true, false, false, false];
    const asked = [];
    await t('Practice: correct answers show "Correct!" and the explanation; wrong ones show the right answer', async () => {
      for (let i = 0; i < 10; i++) {
        const q = await answer(page, planned[i]);
        asked.push(q);
        const fb = await page.locator('.feedback').first();
        const txt = await fb.textContent();
        if (planned[i]) assert(/Correct!/.test(txt), `Q${i + 1} ${txt}`);
        else { assert(/Not quite\./.test(txt), `Q${i + 1} ${txt}`); assert(txt.includes(answerText({ ...q, correctIndex: q.answer }).replace(/\s+/g, ' ')) || txt.includes(q.options ? q.options[q.answer] : formatNumber(q.answer)), 'correct answer not shown: ' + txt); }
        assert(txt.includes(q.explanation.slice(0, 40)), 'explanation missing');
        if (i < 9) await page.getByRole('button', { name: 'Next', exact: true }).click();
      }
    });
    await t('Practice: after checking, the question is locked (cannot change the answer)', async () => {
      const q = asked[9];
      if (q.options) assert(await page.locator('.options').evaluate((f) => f.disabled)); else assert(await page.locator('input[type=text]').isDisabled());
      assert(await page.getByRole('button', { name: 'Check answer' }).isDisabled());
    });
    await t('Practice: navigation grid, Previous/Next, progress bar and mark-for-review work', async () => {
      assert((await page.locator('.progress').getAttribute('aria-valuenow')) === '10');
      await page.locator('.qnav-btn').nth(0).click(); assert(/Question 1 of 10/.test(await page.textContent('.progress-text')));
      assert(/correct/.test(await page.locator('.qnav-btn').nth(0).getAttribute('aria-label')) && /incorrectly/.test(await page.locator('.qnav-btn').nth(9).getAttribute('aria-label')));
      await page.getByRole('button', { name: 'Mark for review' }).click();
      assert((await page.getByRole('button', { name: /Marked for review/ }).getAttribute('aria-pressed')) === 'true');
      assert(/marked for review/.test(await page.locator('.qnav-btn').nth(0).getAttribute('aria-label')));
      await page.getByRole('button', { name: /Marked for review/ }).click();
      assert((await page.getByRole('button', { name: 'Previous' }).isDisabled()));
      await page.getByRole('button', { name: 'Next', exact: true }).click(); assert(/Question 2 of 10/.test(await page.textContent('.progress-text')));
    });
    await t('Practice: Finish -> summary shows score 7/10, accuracy 70%, topic table adds up', async () => {
      await page.getByRole('button', { name: 'Finish quiz' }).click(); await page.waitForSelector('.summary');
      const h = await dd(page, '.summary .hud');
      assert(h.Score === '7 / 10' && h.Accuracy === '70%', JSON.stringify(h));
      const rows = await page.$$eval('.summary table tbody tr', (r) => r.map((x) => [...x.children].map((c) => c.textContent)));
      assert(rows.reduce((n, r) => n + Number(r[1]), 0) === 7 && rows.reduce((n, r) => n + Number(r[2]), 0) === 10, JSON.stringify(rows));
      assert(/Result saved on this device/.test(await page.textContent('.summary')));
    });
    await t('Mistake review lists exactly the 3 wrong questions; "All questions" lists 10; explanations shown', async () => {
      assert((await page.locator('.review-item').count()) === 3);
      const shown = await page.$$eval('.review-item .q-text', (e) => e.map((x) => x.textContent));
      for (const i of [7, 8, 9]) assert(shown.includes(asked[i].question), 'missing mistake ' + i);
      assert((await page.locator('.review-item .explain').first().textContent()).length > 20);
      await page.getByRole('button', { name: /All questions \(10\)/ }).click(); assert((await page.locator('.review-item').count()) === 10);
      assert((await page.locator('.review-item.good').count()) === 7 && (await page.locator('.review-item.bad').count()) === 3);
    });
    await t('Retry missed: opens a practice quiz with exactly the 3 missed questions; all correct -> 3/3', async () => {
      await page.getByRole('button', { name: /Retry the 3 I missed/ }).click(); await page.waitForSelector('.runner');
      assert(/Question 1 of 3/.test(await page.textContent('.progress-text')));
      const seen = [];
      for (let i = 0; i < 3; i++) { seen.push((await answer(page, true)).question); if (i < 2) await page.getByRole('button', { name: 'Next', exact: true }).click(); }
      for (const i of [7, 8, 9]) assert(seen.includes(asked[i].question), 'retry question missing');
      await page.getByRole('button', { name: 'Finish quiz' }).click(); await page.waitForSelector('.summary');
      assert((await dd(page, '.summary .hud')).Score === '3 / 3');
      assert((await page.locator('.review-item').count()) === 3 && (await page.locator('.review-item.good').count()) === 3, 'with no mistakes the review defaults to all questions');
      assert((await page.getByRole('button', { name: /Retry the/ }).count()) === 0, 'no retry button when nothing was missed');
      await page.getByRole('button', { name: /Mistakes only \(0\)/ }).click(); assert(/No mistakes/.test(await page.textContent('.summary')));
    });
    await t('Progress persists: hub shows 2 completed quizzes, 13 answered, 77% accuracy; survives refresh', async () => {
      await page.goto(BASE + '/productive'); await page.waitForSelector('#prog-h');
      let h = await dd(page, 'section[aria-labelledby="prog-h"] .hud');
      assert(h['Quizzes completed'] === '2' && h['Questions answered'] === '13' && h['Overall accuracy'] === '77%', JSON.stringify(h));
      await page.reload(); await page.waitForSelector('#prog-h');
      h = await dd(page, 'section[aria-labelledby="prog-h"] .hud'); assert(h['Quizzes completed'] === '2');
      assert((await page.locator('section[aria-labelledby="prog-h"] table').nth(1).locator('tbody tr').count()) === 2, 'recent quizzes rows');
    });
    await t('Home "Recently used" lists the quiz after finishing one', async () => {
      await page.goto(BASE + '/'); await page.waitForSelector('#recent-h');
      assert(/Physics quiz/.test(await page.textContent('section[aria-labelledby="recent-h"]')));
    });
    await t('Clear progress asks for confirmation, can be cancelled, then clears', async () => {
      await page.goto(BASE + '/productive'); await page.waitForSelector('#prog-h');
      await page.getByRole('button', { name: /Clear my progress/ }).click(); await page.getByRole('button', { name: 'Cancel' }).click();
      assert((await dd(page, 'section[aria-labelledby="prog-h"] .hud'))['Quizzes completed'] === '2');
      await page.getByRole('button', { name: /Clear my progress/ }).click(); await page.getByRole('button', { name: 'Yes, clear progress' }).click();
      assert(/No quizzes completed yet/.test(await page.textContent('section[aria-labelledby="prog-h"]')));
    });
    await ctx.close();
  }

  // =================== Input handling: numeric formats, validation, keyboard ===================
  {
    const { ctx, page } = await mk();
    await configure(page, { subject: 'maths', topics: ['Probability and Statistics'], formats: ['numerical'], count: 3 });
    await startBtn(page).click(); await page.waitForSelector('.runner');
    await t('Numeric input: invalid text is rejected without locking the question', async () => {
      await page.fill('input[type=text]', 'abc'); await page.getByRole('button', { name: 'Check answer' }).click();
      assert(/Enter a number/.test(await page.textContent('.field-error')));
      assert(!(await page.locator('input[type=text]').isDisabled()), 'should not lock');
      await page.fill('input[type=text]', ''); await page.getByRole('button', { name: 'Check answer' }).click(); assert(/Type an answer first/.test(await page.textContent('.field-error')));
    });
    await t('Numeric input: fractions, decimals and typed units are accepted; Enter key checks the answer', async () => {
      for (let i = 0; i < 3; i++) {
        const q = byText(await qText(page));
        const typed = q.id === 'mat-prb-01' ? '1/4' : q.id === 'mat-prb-02' ? '1/6' : '8 ';
        await page.fill('input[type=text]', typed); await page.press('input[type=text]', 'Enter');
        assert(/Correct!/.test(await page.locator('.feedback').textContent()), q.id + ' typed ' + typed);
        if (i < 2) await page.getByRole('button', { name: 'Next', exact: true }).click();
      }
    });
    await t('Quit without saving: nothing is recorded in progress', async () => {
      await page.getByRole('button', { name: 'Quit without saving' }).click(); await page.waitForSelector('#count');
      await page.goto(BASE + '/productive'); await page.waitForSelector('#prog-h');
      assert(/No quizzes completed yet/.test(await page.textContent('section[aria-labelledby="prog-h"]')));
    });
    await ctx.close();
  }
  {
    const { ctx, page } = await mk();
    await configure(page, { subject: 'physics', formats: ['mcq', 'conceptual'], count: 3 }); // physics has only 2 pure MCQs, so include conceptual (also choice-based)
    await startBtn(page).click(); await page.waitForSelector('.option');
    await t('Keyboard: radio options can be reached with Tab and changed with arrow keys; Check answer works', async () => {
      await page.locator('.option input').first().focus(); await page.keyboard.press('ArrowDown');
      assert(await page.locator('.option input').nth(1).isChecked());
      await page.keyboard.press('Tab'); // moves out of the radio group
      await page.getByRole('button', { name: 'Check answer' }).focus(); await page.keyboard.press('Enter');
      assert((await page.locator('.feedback').count()) === 1);
    });
    await t('Check without choosing an answer shows a message', async () => {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      await page.getByRole('button', { name: 'Check answer' }).click(); assert(/Choose an answer first/.test(await page.textContent('.field-error')));
    });
    await t('Finish with unchecked questions asks to confirm and reports counts; Keep going returns', async () => {
      await page.getByRole('button', { name: 'Finish quiz' }).click();
      const c = await page.textContent('[role=alertdialog]'); assert(/2 questions are not checked/.test(c), c);
      await page.getByRole('button', { name: 'Keep going' }).click(); assert((await page.locator('[role=alertdialog]').count()) === 0);
      await page.getByRole('button', { name: 'Finish quiz' }).click(); await page.getByRole('button', { name: 'Finish and see results' }).click(); await page.waitForSelector('.summary');
      const h = await dd(page, '.summary .hud'); assert(/\/ 3$/.test(h.Score), JSON.stringify(h));
      assert(/2 unanswered/.test(await page.textContent('.summary')));
    });
    await ctx.close();
  }

  // =================== Weak-topic indicators from real attempts ===================
  {
    const { ctx, page } = await mk();
    // Quiz 1: Kinematics (3 questions), all wrong -> 0 of 3 -> weak
    await configure(page, { subject: 'physics', topics: ['Kinematics'], count: 3 }); await startBtn(page).click(); await page.waitForSelector('.runner');
    for (let i = 0; i < 3; i++) { await answer(page, false); if (i < 2) await page.getByRole('button', { name: 'Next', exact: true }).click(); }
    await page.getByRole('button', { name: 'Finish quiz' }).click(); await page.waitForSelector('.summary');
    // Quiz 2: Electricity, 2 questions, wrong -> only 2 attempts -> not enough data
    await configure(page, { subject: 'physics', topics: ['Electricity'], count: 2 }); await startBtn(page).click(); await page.waitForSelector('.runner');
    for (let i = 0; i < 2; i++) { await answer(page, false); if (i < 1) await page.getByRole('button', { name: 'Next', exact: true }).click(); }
    await page.getByRole('button', { name: 'Finish quiz' }).click(); await page.waitForSelector('.summary');
    await page.goto(BASE + '/productive'); await page.waitForSelector('#prog-h');
    const rowFor = async (topic) => (await page.locator('section[aria-labelledby="prog-h"] tr', { hasText: topic }).first().textContent());
    await t('Weak topics: a topic answered 3+ times with <60% is flagged "Needs practice" with its evidence', async () => {
      const box = await page.locator('section[aria-labelledby="prog-h"] .card', { hasText: 'Needs practice' }).first().textContent();
      assert(/Kinematics/.test(box) && /0 of 3 correct/.test(box), box);
    });
    await t('Weak topics: topics with too few answers are "Not enough data yet", never flagged', async () => {
      assert(/Not enough data yet/.test(await rowFor('Electricity')) && /2/.test(await rowFor('Electricity')));
      const box = await page.locator('section[aria-labelledby="prog-h"] .card', { hasText: 'Needs practice' }).first().textContent();
      assert(!/Electricity/.test(box), 'Electricity wrongly flagged');
    });
    await t('Weak topics: topics never attempted are "Not attempted" and never flagged (Thermal, Chemistry, Maths, Biology)', async () => {
      for (const tp of ['Thermal Physics', 'Chemical Bonding', 'Algebra', 'Cell Biology']) assert(/Not attempted/.test(await rowFor(tp)), tp + ': ' + await rowFor(tp));
      const box = await page.locator('section[aria-labelledby="prog-h"] .card', { hasText: 'Needs practice' }).first().textContent();
      for (const tp of ['Thermal', 'Bonding', 'Algebra', 'Cell Biology']) assert(!box.includes(tp), tp + ' flagged');
    });
    await t('Recently practised lists the topics actually practised', async () => {
      const box = await page.locator('section[aria-labelledby="prog-h"] .card', { hasText: 'Recently practised' }).first().textContent();
      assert(/Kinematics/.test(box) && /Electricity/.test(box) && !/Algebra/.test(box), box);
    });
    await ctx.close();
  }

  // =================== Challenge mode ===================
  {
    const { ctx, page } = await mk();
    await configure(page, { subject: 'chemistry', mode: 'challenge', count: 5, perQ: 30 });
    await t('Challenge: preview shows the time limit (5 x 30 s = 2:30)', async () => { assert(/Time limit\s*2:30/.test((await page.textContent('.preview')).replace(/\s+/g, ' ').replace('Time limit', 'Time limit '))); });
    await startBtn(page).click(); await page.waitForSelector('.runner');
    let t0;
    await t('Challenge: countdown timer is shown and counts down; no answer feedback while playing', async () => {
      t0 = await page.locator('[role=timer]').textContent(); assert(/2:(29|30) left/.test(t0), t0);
      await sleep(2300); const t1 = await page.locator('[role=timer]').textContent(); assert(t1 !== t0, 'timer did not move: ' + t1);
      const q = await answer(page, true, { check: false });
      assert((await page.getByRole('button', { name: 'Check answer' }).count()) === 0, 'no Check button in challenge'); assert((await page.locator('.feedback').count()) === 0);
    });
    await t('Challenge: answers can be changed before finishing; unanswered questions allowed', async () => {
      const q0 = byText(await qText(page));
      if (q0.options) { const tx = await optionTexts(page); const wrong = (tx.indexOf(q0.options[q0.answer]) + 1) % tx.length; await page.locator('.option').nth(wrong).click(); await answer(page, true, { check: false }); assert(await page.locator('.option.selected').count() === 1); }
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      await answer(page, true, { check: false }); await page.getByRole('button', { name: 'Next', exact: true }).click();
      await answer(page, false, { check: false }); // Q3 wrong; Q4 and Q5 left unanswered
    });
    await t('Challenge: finishing early computes points = 10 x correct + time bonus; accuracy and elapsed shown', async () => {
      await page.getByRole('button', { name: 'Finish quiz' }).click(); await page.getByRole('button', { name: 'Finish and see results' }).click(); await page.waitForSelector('.summary');
      const h = await dd(page, '.summary .hud'); assert(h.Score === '2 / 5', JSON.stringify(h));
      assert(h.Accuracy === '67%', h.Accuracy); assert(/^\d+:\d\d$/.test(h['Time used']));
      const bonus = Number((await page.textContent('.summary')).match(/\+ (\d+) time bonus/)[1]);
      assert(Number(h.Points) === 20 + bonus && bonus >= 11 && bonus <= 14, `points ${h.Points}, bonus ${bonus}`);
      assert(/3 answered, 2 unanswered/.test(await page.textContent('.summary')));
      return `points ${h.Points} (20 + ${bonus})`;
    });
    await t('Challenge: answer review shows correct/incorrect/unanswered with explanations', async () => {
      await page.getByRole('button', { name: /All questions \(5\)/ }).click();
      assert((await page.locator('.review-item.good').count()) === 2 && (await page.locator('.review-item.bad').count()) === 1 && (await page.locator('.review-item.skip').count()) === 2);
    });
    // Timeout path: 1 question, 30 s limit
    await configure(page, { subject: 'chemistry', mode: 'challenge', count: 1, perQ: 30 }); await startBtn(page).click(); await page.waitForSelector('.runner');
    await t('Challenge: when the timer reaches zero the quiz ends by itself (unanswered = not scored)', async () => {
      await page.waitForSelector('.summary', { timeout: 36000 });
      assert(/time ran out/.test(await page.textContent('.summary'))); const h = await dd(page, '.summary .hud');
      assert(h.Score === '0 / 1' && h['Time used'] === '0:30', JSON.stringify(h));
      assert(/1 unanswered/.test(await page.textContent('.summary')));
    });
    await ctx.close();
  }

  // =================== Teacher worksheets ===================
  {
    const { ctx, page } = await mk();
    await page.goto(BASE + '/productive/teacher'); await page.waitForSelector('#ws-title');
    await page.fill('#ws-title', 'Unit test sheet'); await page.fill('#ws-note', 'Section B');
    await page.selectOption('#subject', 'chemistry'); await page.fill('#count', '9');
    await page.getByRole('button', { name: 'Generate worksheet' }).click(); await page.waitForSelector('#sheet-worksheet');
    await t('Teacher: worksheet preview has title, note, name/date lines and the requested number of questions', async () => {
      const h = await page.textContent('#sheet-worksheet .sheet-head');
      assert(/Unit test sheet/.test(h) && /Section B/.test(h) && /Name:/.test(h) && /Date:/.test(h) && /9 questions/.test(h), h);
      assert((await page.locator('#sheet-worksheet .sheet-q').count()) === 9);
    });
    await t('Teacher: worksheet does not reveal answers; key tab shows the key and hides the worksheet', async () => {
      const ws = await page.textContent('#sheet-worksheet'); assert(!/Correct answer|Explanation/i.test(ws));
      assert(!(await page.locator('#sheet-worksheet').isHidden()) && (await page.locator('#sheet-key').isHidden()));
      await page.getByRole('tab', { name: 'Answer key' }).click();
      assert((await page.locator('#sheet-key').isVisible()) && (await page.locator('#sheet-worksheet').isHidden()));
      await page.getByRole('tab', { name: 'Worksheet' }).click();
    });
    await t('Teacher: every answer-key entry matches the bank (letters map to the right option text)', async () => {
      const sheet = await page.$$eval('#sheet-worksheet .sheet-q', (qs) => qs.map((q) => ({ q: q.querySelector('.sheet-qtext').textContent, opts: [...q.querySelectorAll('.sheet-opts li')].map((li) => li.textContent.replace(/^\(\w\)\s*/, '').trim()), unit: q.querySelector('.sheet-ans span')?.textContent || '' })));
      const key = await page.$$eval('#sheet-key .sheet-q', (qs) => qs.map((q) => ({ a: q.querySelector('.key-answer').textContent.trim(), e: q.querySelector('.key-expl').textContent.trim() })));
      assert(sheet.length === 9 && key.length === 9);
      assert(new Set(sheet.map((s) => s.q)).size === 9, 'duplicate questions on sheet');
      sheet.forEach((s, i) => {
        const b = byText(s.q);
        assert(key[i].e === b.explanation, 'explanation mismatch Q' + (i + 1));
        if (b.options) { const m = key[i].a.match(/^\(([A-F])\)\s*(.*)$/); assert(m, key[i].a); assert(s.opts[m[1].charCodeAt(0) - 65] === b.options[b.answer] && m[2] === b.options[b.answer], `Q${i + 1} letter ${m[1]} -> ${s.opts[m[1].charCodeAt(0) - 65]} vs ${b.options[b.answer]}`); }
        else { assert(key[i].a === `${formatNumber(b.answer)}${b.unit ? ' ' + b.unit : ''}`, key[i].a); }
      });
    });
    await t('Teacher: Regenerate gives a new random selection', async () => {
      const first = await page.$$eval('#sheet-worksheet .sheet-qtext', (e) => e.map((x) => x.textContent).join('|'));
      let different = false; for (let i = 0; i < 6 && !different; i++) { await page.getByRole('button', { name: 'Generate a new worksheet' }).click(); different = (await page.$$eval('#sheet-worksheet .sheet-qtext', (e) => e.map((x) => x.textContent).join('|'))) !== first; }
      assert(different);
    });
    await t('Teacher: shortfall is explained on the sheet (Thermal Physics has 1 question)', async () => {
      await page.selectOption('#subject', 'physics'); await page.getByRole('button', { name: 'Clear' }).click();
      await page.locator('.topic-list label.check', { hasText: 'Thermal Physics' }).first().locator('input').check(); await page.fill('#count', '10');
      assert(/Only 1 question match/.test(await page.textContent('.preview')));
      await page.getByRole('button', { name: /Generate/ }).click();
      assert((await page.locator('#sheet-worksheet .sheet-q').count()) === 1); assert(/only 1 matched your settings \(you asked for 10\)/.test(await page.textContent('.sheet-area .notice')));
    });
    await t('Teacher: Print buttons select what gets printed (worksheet / key / both) and then reset', async () => {
      await page.getByRole('button', { name: 'Print worksheet' }).click(); await page.getByRole('button', { name: 'Print answer key' }).click(); await page.getByRole('button', { name: /Print both/ }).click();
      const calls = await page.evaluate(() => window.__prints);
      assert(calls.length === 3 && /print-worksheet/.test(calls[0]) && /print-key/.test(calls[1]) && /print-both/.test(calls[2]) && !/print-worksheet/.test(calls[1]), JSON.stringify(calls));
      assert(!(await page.evaluate(() => /print-/.test(document.body.className))), 'print class not removed after printing');
    });
    // Print layout: render real PDFs with Chromium's print engine and inspect the text per page.
    await page.selectOption('#subject', 'physics'); await page.getByRole('button', { name: 'Select all' }).click(); await page.fill('#count', '12');
    await page.getByRole('button', { name: /Generate/ }).click(); await page.waitForSelector('#sheet-worksheet');
    const pdfText = async (cls, file) => {
      await page.evaluate((c) => { document.body.className = c; }, cls);
      await page.pdf({ path: file, format: 'A4', printBackground: true, preferCSSPageSize: true });
      const n = Number(execFileSync('pdfinfo', [file]).toString().match(/Pages:\s+(\d+)/)[1]);
      const pages = []; for (let i = 1; i <= n; i++) pages.push(execFileSync('pdftotext', ['-f', String(i), '-l', String(i), '-layout', file, '-']).toString());
      await page.evaluate(() => { document.body.className = ''; });
      return pages;
    };
    await page.emulateMedia({ media: 'print' });
    let wsPages, keyPages, bothPages;
    await t('PDF (Chromium print engine): worksheet-only output has questions, no answer key, no site chrome', async () => {
      wsPages = await pdfText('print-worksheet', OUT + '/worksheet.pdf'); const all = wsPages.join('\n');
      assert(/Name:/.test(all) && /Date:/.test(all) && /Unit test sheet/.test(all), all.slice(0, 300));
      assert(!/Answer key/.test(all) && !/Skip to content|Productive Zone|Help/.test(all), 'chrome/key leaked into worksheet PDF');
      assert((all.match(/^\s*\d+\.\s/gm) || []).length >= 10 || /12\./.test(all));
      return wsPages.length + ' page(s)';
    });
    await t('PDF: answer-key-only output has the key and none of the worksheet fields', async () => {
      keyPages = await pdfText('print-key', OUT + '/key.pdf'); const all = keyPages.join('\n');
      assert(/Answer key/.test(all) && /Teacher copy/.test(all) && !/Name:/.test(all), all.slice(0, 300));
      return keyPages.length + ' page(s)';
    });
    await t('PDF: "print both" puts the worksheet and the answer key on separate pages', async () => {
      bothPages = await pdfText('print-both', OUT + '/both.pdf');
      const firstKey = bothPages.findIndex((p) => /Answer key/.test(p));
      assert(firstKey > 0, 'key does not start on a later page'); assert(!/Answer key/.test(bothPages.slice(0, firstKey).join('')) && bothPages.slice(0, firstKey).some((p) => /Name:/.test(p)));
      assert(!bothPages.slice(firstKey).some((p) => /Name:/.test(p)), 'worksheet content after key start');
      assert(bothPages.length === wsPages.length + keyPages.length, `pages ${bothPages.length} vs ${wsPages.length}+${keyPages.length}`);
    });
    await t('PDF: with no print mode chosen nothing from the sheets prints (page is empty of sheet content)', async () => {
      const p = await pdfText('', OUT + '/none.pdf'); assert(!/Name:/.test(p.join('')) && !/Answer key/.test(p.join('')));
    });
    await t('PDF: Greek letters and symbols render (e.g. Ω, λ, ²) in the generated PDF text', async () => {
      const all = bothPages.join('\n'); assert(/Ω|²|°/.test(all), 'no special characters found');
    });
    await page.emulateMedia({ media: 'screen' });
    await ctx.close();
  }

  // =================== Mobile ===================
  {
    const { ctx, page } = await mk({ viewport: { width: 375, height: 760 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    for (const [name, url] of [['hub', '/productive'], ['quiz builder', '/productive/quiz'], ['teacher builder', '/productive/teacher']]) {
      await t(`Mobile 375px: ${name} has no horizontal overflow`, async () => { await page.goto(BASE + url); await page.waitForSelector('h1'); await sleep(200); assert(!(await overflow())); });
    }
    await page.goto(BASE + '/productive/quiz?subject=maths'); await page.waitForSelector('#count'); await page.fill('#count', '12'); await startBtn(page).click(); await page.waitForSelector('.runner');
    await t('Mobile 375px: quiz runner (12-question nav grid) has no horizontal overflow and is usable by tap', async () => {
      assert(!(await overflow())); await page.screenshot({ path: OUT + '/runner-mobile.png' });
      const q = await answer(page, true, { check: false });
      await page.getByRole('button', { name: 'Check answer' }).tap(); assert(/Correct!/.test(await page.locator('.feedback').textContent()));
    });
    await t('Mobile 375px: summary has no horizontal overflow', async () => {
      await page.getByRole('button', { name: 'Finish quiz' }).tap(); await page.getByRole('button', { name: 'Finish and see results' }).tap(); await page.waitForSelector('.summary'); assert(!(await overflow()));
    });
    await page.goto(BASE + '/productive/teacher'); await page.waitForSelector('#ws-title'); await page.getByRole('button', { name: 'Generate worksheet' }).tap(); await page.waitForSelector('#sheet-worksheet');
    await t('Mobile 375px: teacher preview has no horizontal overflow', async () => { assert(!(await overflow())); });
    await ctx.close();
  }

  // =================== Screenshots, both themes ===================
  {
    const { ctx, page } = await mk();
    await t('Screenshots of hub, builder, runner, summary and worksheet in dark and light themes (viewed manually)', async () => {
      for (const th of ['dark', 'light']) {
        await page.goto(BASE + '/'); await page.evaluate((x) => localStorage.setItem('workshop:prefs', JSON.stringify({ theme: x, onboardingDismissed: true })), th);
        await page.goto(BASE + '/productive/quiz?subject=chemistry'); await page.reload(); await page.waitForSelector('#count');
        await page.screenshot({ path: `${OUT}/builder-${th}.png`, fullPage: true });
        await startBtn(page).click(); await page.waitForSelector('.runner');
        await answer(page, true); await page.screenshot({ path: `${OUT}/runner-${th}.png`, fullPage: true });
        await page.getByRole('button', { name: 'Finish quiz' }).click(); await page.getByRole('button', { name: 'Finish and see results' }).click(); await page.waitForSelector('.summary');
        await page.screenshot({ path: `${OUT}/summary-${th}.png`, fullPage: true });
        await page.goto(BASE + '/productive/teacher'); await page.getByRole('button', { name: 'Generate worksheet' }).click(); await page.waitForSelector('#sheet-worksheet');
        await page.locator('#sheet-worksheet').screenshot({ path: `${OUT}/worksheet-${th}.png` });
        await page.goto(BASE + '/productive'); await page.waitForSelector('#prog-h'); await page.screenshot({ path: `${OUT}/hub-${th}.png`, fullPage: true });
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
