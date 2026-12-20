#!/usr/bin/env node
// Branch-relative SemVer helper for WODROLL.
//
// The target version is always computed from the version on the BASE branch
// (origin/main by default), never from the working copy. That makes the bump
// idempotent: running it twice in one branch cannot double-bump, and a later,
// higher level (patch -> minor) upgrades the existing bump instead of stacking.
//
// Usage:
//   node bump_version.mjs suggest            analyse the diff, propose a level
//   node bump_version.mjs <level> [flags]    level = patch | minor | major | X.Y.Z
//   node bump_version.mjs check              exit 1 unless version > base version
// Flags: --base <ref> (default origin/main, falls back to main), --dry-run, --no-fetch
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../../..');
const pkgPath = path.join(repoRoot, 'package.json');
const lockPath = path.join(repoRoot, 'package-lock.json');

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const baseIdx = args.indexOf('--base');
const baseArg = baseIdx >= 0 ? args[baseIdx + 1] : null;
const positional = args.filter((a, i) => !a.startsWith('--') && (baseIdx < 0 || i !== baseIdx + 1));
const command = positional[0] || 'suggest';
const dryRun = flag('--dry-run');

const git = (...a) =>
  execFileSync('git', a, {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  }).trim();
const tryGit = (...a) => {
  try {
    return git(...a);
  } catch {
    return null;
  }
};

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;
const parse = (v) => {
  const m = SEMVER.exec(v);
  if (!m) throw new Error(`Unsupported version format: "${v}"`);
  return m.slice(1).map(Number);
};
const cmp = (a, b) => {
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
};
const bump = (v, level) => {
  const [ma, mi, pa] = parse(v);
  if (level === 'patch') return `${ma}.${mi}.${pa + 1}`;
  if (level === 'minor') return `${ma}.${mi + 1}.0`;
  if (level === 'major') return `${ma + 1}.0.0`;
  if (SEMVER.test(level)) return level;
  throw new Error(`Invalid level "${level}". Use patch, minor, major or X.Y.Z.`);
};

// ---- base resolution -------------------------------------------------------
if (!flag('--no-fetch')) tryGit('fetch', '--quiet', 'origin', 'main');
const baseRef = [baseArg, 'origin/main', 'main']
  .filter(Boolean)
  .find((r) => tryGit('rev-parse', '--verify', '--quiet', r));
if (!baseRef) throw new Error('No base ref found (tried origin/main and main). Pass --base <ref>.');
const baseVersion = JSON.parse(git('show', `${baseRef}:package.json`)).version;
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const currentVersion = pkg.version;

// ---- diff analysis ---------------------------------------------------------
function analyse() {
  const mergeBase = tryGit('merge-base', baseRef, 'HEAD') || baseRef;
  const files = new Set();
  for (const out of [
    tryGit('diff', '--name-only', mergeBase), // committed + uncommitted tracked changes
    tryGit('ls-files', '--others', '--exclude-standard') // new untracked files
  ]) {
    for (const f of (out || '').split('\n')) if (f) files.add(f);
  }
  files.delete('package.json');
  files.delete('package-lock.json');
  const subjects = (tryGit('log', '--format=%s%n%b', `${mergeBase}..HEAD`) || '').split('\n');
  return { files: [...files], subjects };
}

function suggest({ files, subjects }) {
  const reasons = [];
  const text = subjects.join('\n');
  const runtime = files.filter(
    (f) => /^(src|css|index\.html|public)\//.test(f) || f === 'index.html'
  );
  const added = (
    tryGit('diff', '--name-status', tryGit('merge-base', baseRef, 'HEAD') || baseRef) || ''
  )
    .split('\n')
    .filter((l) => l.startsWith('A\t'))
    .map((l) => l.slice(2));

  if (/BREAKING CHANGE|^\w+(\([^)]*\))?!:/m.test(text))
    reasons.push(['major', 'commit message declares a breaking change']);
  const risky = files.filter(
    (f) => /(share|storage|persist|migrat)/i.test(f) && f.startsWith('src/')
  );
  if (risky.length)
    reasons.push([
      'review',
      `touches share-URL / persistence code (${risky.join(', ')}): if old links or saved data stop working, this is MAJOR`
    ]);
  if (/^feat(\([^)]*\))?:/m.test(text)) reasons.push(['minor', 'commit message uses feat:']);
  const newUi = added.filter((f) => /^src\/(ui|components|features)\//.test(f));
  if (newUi.length) reasons.push(['minor', `new UI modules: ${newUi.join(', ')}`]);
  if (!runtime.length)
    reasons.push(['patch', 'no runtime files changed (tooling, tests, docs, deps)']);
  if (!reasons.some(([l]) => l === 'major' || l === 'minor'))
    reasons.push(['patch', 'fixes / refactors / content / perf / deps']);

  const rank = { patch: 0, minor: 1, major: 2 };
  const level = reasons.filter(([l]) => l in rank).sort((a, b) => rank[b[0]] - rank[a[0]])[0][0];
  return { level, reasons };
}

// ---- commands --------------------------------------------------------------
if (command === 'check') {
  const ok = cmp(currentVersion, baseVersion) > 0;
  console.log(`${ok ? 'OK' : 'FAIL'}: package.json ${currentVersion} vs ${baseRef} ${baseVersion}`);
  process.exit(ok ? 0 : 1);
}

if (command === 'suggest') {
  const info = analyse();
  const { level, reasons } = suggest(info);
  console.log(`base ${baseRef}: ${baseVersion} | working copy: ${currentVersion}`);
  console.log(
    `changed files (${info.files.length}):\n${info.files.map((f) => `  ${f}`).join('\n') || '  (none)'}`
  );
  console.log('signals:');
  for (const [l, why] of reasons) console.log(`  [${l}] ${why}`);
  console.log(
    `suggested level: ${level}  ->  ${bump(baseVersion, level)}   (heuristic; apply judgment)`
  );
  process.exit(0);
}

const target = bump(baseVersion, command);
if (cmp(target, baseVersion) <= 0)
  throw new Error(`Explicit version ${target} must be greater than base ${baseVersion}.`);

if (cmp(currentVersion, target) >= 0) {
  console.log(
    `Already bumped: working copy ${currentVersion} >= ${target} (base ${baseVersion}). Nothing to do.`
  );
  process.exit(0);
}

if (!dryRun) {
  pkg.version = target;
  fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
  if (fs.existsSync(lockPath)) {
    const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    lock.version = target;
    if (lock.packages?.['']) lock.packages[''].version = target;
    fs.writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`);
  }
}
console.log(
  `${dryRun ? '[dry-run] ' : ''}Version: ${currentVersion} -> ${target} (base ${baseRef} ${baseVersion}, level ${command})`
);
