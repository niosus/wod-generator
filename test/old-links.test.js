// Links made before the second set of rep rules must keep showing the reps they
// were made with, also after the reader changes the intensity or swaps a move.
// The expected values come from v4.3.1 (test/fixtures/make-structure-baseline.mjs).
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { editsOfLink } from './helpers/structure.js';

const core = await import('../src/core/index.js');
const readJson = (rel) => JSON.parse(fs.readFileSync(new URL(rel, import.meta.url), 'utf8'));
const { rolls } = readJson('./fixtures/v4.0.8-encodings.json');
const { oldLinks } = readJson('./fixtures/structure-baseline.json');

test('old links show the same reps as in v4.3.1, also after an edit', async () => {
  assert.equal(oldLinks.length, 108);
  for (const [i, roll] of rolls.entries()) {
    assert.deepEqual(await editsOfLink(core, roll), oldLinks[i], roll.payload);
  }
});
