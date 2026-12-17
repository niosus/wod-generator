// Modules in src/ share code through explicit ES imports and exports, not by
// hanging values on globalThis / window. A global written as a side effect
// makes the result depend on which module happened to load first, and hides
// the real dependency graph. This test fails on any new global write in src/.
//
// Import cycles and bare reads of undeclared names are caught by Biome
// (suspicious/noImportCycles, correctness/noUndeclaredVariables in biome.jsonc).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));

// Globals that something outside the ES module graph really needs.
// Key: `<file relative to src/>:<global name>`. Value: why it must stay.
const ALLOWLIST = {
  'ui/extensions.js:WodrollExtensions':
    'Public extension API. Scripts outside the module graph (the iOS app shell ' +
    'overlay bundle, wodroll-native.js) register through globalThis.WodrollExtensions, ' +
    'and may run before or after this module.'
};

// globalThis.X = / window.X = / self.X = / globalThis['X'] =, plus the
// Object.assign / Object.defineProperty forms.
const ASSIGN =
  /\b(?:globalThis|window|self)\s*(?:\.\s*([A-Za-z_$][\w$]*)|\[\s*['"`]([^'"`]+)['"`]\s*\])\s*(?:=(?!=)|\+=|-=|\|\|=|\?\?=|&&=)/g;
const BULK = /Object\.(?:assign|defineProperty|defineProperties)\(\s*(?:globalThis|window|self)\b/g;

function jsFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return jsFiles(full);
    return /\.(?:m?js)$/.test(e.name) ? [full] : [];
  });
}

function globalWrites() {
  const found = [];
  for (const file of jsFiles(SRC)) {
    const rel = path.relative(SRC, file).split(path.sep).join('/');
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      for (const m of line.matchAll(ASSIGN)) {
        found.push({ key: `${rel}:${m[1] || m[2]}`, where: `src/${rel}:${i + 1}` });
      }
      for (const _ of line.matchAll(BULK)) {
        found.push({ key: `${rel}:<bulk>`, where: `src/${rel}:${i + 1}` });
      }
    });
  }
  return found;
}

test('src/ assigns no globals outside the allowlist', () => {
  const unexpected = globalWrites().filter((w) => !(w.key in ALLOWLIST));
  assert.deepEqual(
    unexpected.map((w) => `${w.where} (${w.key.split(':')[1]})`),
    [],
    'Export the value and import it where it is used instead of writing a global. ' +
      'If a non-module consumer truly needs it, add it to ALLOWLIST with the reason.'
  );
});

test('every allowlist entry is still used', () => {
  const keys = new Set(globalWrites().map((w) => w.key));
  const stale = Object.keys(ALLOWLIST).filter((k) => !keys.has(k));
  assert.deepEqual(stale, [], 'Remove allowlist entries for globals src/ no longer writes.');
});

test('the scanner recognises the assignment forms it guards against', () => {
  const sample = [
    'globalThis.Foo = Foo;',
    "window['Bar'] = 1;",
    'self.Baz ||= {};',
    'Object.assign(globalThis, { Qux });'
  ];
  const hits = sample.flatMap((l) => [...l.matchAll(ASSIGN), ...l.matchAll(BULK)]);
  assert.equal(hits.length, 4);
  assert.equal([...'if (globalThis.Foo === Foo) {}'.matchAll(ASSIGN)].length, 0);
});
