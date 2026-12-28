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
  let schemes = 0;
  let newlySwappable = 0;
  for (const [i, roll] of rolls.entries()) {
    const now = await editsOfLink(core, roll);
    const old = oldLinks[i];
    // The exception: when a move with a ladder or a 21-15-9 was swapped, v4.3.1 kept
    // the old move's ladder or gave a flat count (see swap-counts.test.js).
    if (old.swapped && /\.\.\.|\d - \d/.test(old.opened[0]) && now.swapped[0] !== old.swapped[0]) {
      schemes++;
      assert.match(now.swapped[0], /\.\.\.|\d[ms]? - \d/);
      now.swapped[0] = old.swapped[0];
    }
    // v4.3.1 had no swap or easier version for some moves that have one now. The
    // workout itself must still open the same.
    if (old.swapped === null && now.swapped !== null) {
      newlySwappable++;
      now.swapped = null;
    }
    assert.deepEqual(now, old, roll.payload);
  }
  assert.ok(schemes < 10, `${schemes} differ`);
  assert.equal(newlySwappable, 5);
});
