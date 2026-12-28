// Saved animation frames: guards the planned poses.js -> table refactor.
// For every poseType the animator can draw, the joint coordinates and props
// computed across a full cycle are hashed; any drift changes the hash.
// Update intentionally with: npm run test:update-snapshots
import './setup-globals.js';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { jsonSnapshot } from './helpers/snapshot.js';

const { MOVEMENTS_DB, BiomechanicalStickAnimator } = await import('../src/core/index.js');

const snap = jsonSnapshot(new URL('./__snapshots__/animator-frames.json', import.meta.url));
after(() => snap.finish());

const FRAMES = 120;
const CYCLE_MS = 6000; // covers every pose cycle but the last 420ms of the box step-up
const poseTypes = [...new Set(MOVEMENTS_DB.map((m) => m.poseType))].sort();

// Round so the hash is stable across platforms while still catching any
// visible change (1e-4 px is far below one rendered pixel).
const round = (_key, value) => (typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value);

function framesHash(poseType, options) {
  const hash = createHash('sha256');
  for (let i = 0; i < FRAMES; i++) {
    const frame = BiomechanicalStickAnimator.computePose(
      poseType,
      (i / FRAMES) * CYCLE_MS,
      options
    );
    hash.update(JSON.stringify(frame, round));
    hash.update('\n');
  }
  return hash.digest('hex').slice(0, 32);
}

test('every movement has a poseType', () => {
  assert.ok(poseTypes.length > 100);
  assert.ok(poseTypes.every((pt) => typeof pt === 'string' && pt.length > 0));
});

for (const poseType of poseTypes) {
  test(`animator frames: ${poseType}`, () => {
    snap.check(poseType, {
      right: framesHash(poseType, null),
      left: framesHash(poseType, { side: 'left' })
    });
  });
}
