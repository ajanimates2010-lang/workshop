#!/usr/bin/env node
// One-step setup for The Workshop: checks Node, installs dependencies, verifies the build.
// Usage:  node scripts/setup.mjs [--with-tests] [--skip-build]
//   --with-tests  also install Playwright + its Chromium browser (only needed to run tests/browser-*.cjs)
//   --skip-build  skip the verification build
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));
const MIN_NODE = '20.19.0 or 22.12.0+';
const isWin = process.platform === 'win32';

const say = (m = '') => console.log(m);
const step = (n, m) => say(`\n[${n}] ${m}`);
function fail(msg) { say(`\nSETUP FAILED: ${msg}`); process.exit(1); }

function run(cmd, cmdArgs, label) {
  say(`    $ ${cmd} ${cmdArgs.join(' ')}`);
  // shell:true lets Windows find npm.cmd / npx.cmd. Arguments here are fixed strings, not user input.
  const r = spawnSyncSafe(cmd, cmdArgs);
  if (r.status !== 0) fail(`${label} did not finish (exit code ${r.status ?? 'unknown'}). Scroll up for the error message.`);
}
function spawnSyncSafe(cmd, cmdArgs) {
  return spawnSync(cmd, cmdArgs, { cwd: ROOT, stdio: 'inherit', shell: isWin });
}
function capture(cmd, cmdArgs) {
  const r = spawnSync(cmd, cmdArgs, { cwd: ROOT, encoding: 'utf8', shell: isWin });
  return r.status === 0 ? r.stdout.trim() : null;
}

say('The Workshop - setup');
say('====================');

step(1, 'Checking your tools');
const [major, minor] = process.versions.node.split('.').map(Number);
say(`    Node.js ${process.versions.node}`);
const supportedNode = (major === 20 && minor >= 19) || (major === 22 && minor >= 12) || major > 22;
if (!supportedNode) {
  fail(`Node.js ${MIN_NODE} is required by Vite 8 and React Router 7 (you have ${process.versions.node}). Install a supported LTS version from https://nodejs.org and run setup again.`);
}
const npmVersion = capture('npm', ['--version']);
if (!npmVersion) fail('npm was not found. It normally comes with Node.js. Reinstall Node.js from https://nodejs.org and run setup again.');
say(`    npm ${npmVersion}`);
if (!existsSync(resolve(ROOT, 'package.json'))) fail(`package.json not found in ${ROOT}. Run this script from the project folder.`);

step(2, 'Installing project dependencies (needs an internet connection)');
run('npm', ['install'], 'npm install');

if (args.has('--with-tests')) {
  step('2b', 'Installing Playwright and its Chromium browser for the browser tests (large download)');
  run('npm', ['install', '--no-save', 'playwright'], 'Playwright install');
  run('npx', ['playwright', 'install', 'chromium'], 'Chromium download');
}

if (args.has('--skip-build')) {
  step(3, 'Skipping the verification build (--skip-build)');
} else {
  step(3, 'Checking that the project builds');
  run('npm', ['run', 'build'], 'npm run build');
}

say('\nSETUP COMPLETE');
say('--------------');
say('Start the app:       npm run dev      (then open the address it prints, usually http://localhost:5173)');
say('Production build:    npm run build');
say('Game logic tests:    npm run test:logic');
if (!args.has('--with-tests')) say('Browser tests:       run setup again with --with-tests first (optional)');
say('Whenever you receive a newer version of the project, run setup again.');
