// The pose registry (src/animator/poses/) must stay in sync with the movement
// database: every poseType a movement draws needs a handler, and handlers
// nothing uses are either removed or explicitly allowlisted below.
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { MOVEMENTS_DB, BiomechanicalStickAnimator } = await import('../src/core/index.js');
const { POSES } = await import('../src/animator/poses/index.js');

// Registry entries that no movement currently uses. Keep this list short:
// each entry needs a reason.
const UNUSED_ALLOWLIST = new Map([
  [
    'jump_rope',
    'accepted by the original poseType chain alongside single_unders/double_unders; no movement uses it today'
  ]
]);

const usedPoseTypes = new Set(MOVEMENTS_DB.map((m) => m.poseType));

test('every poseType used by a movement has a registry entry', () => {
  const missing = [...usedPoseTypes].filter((t) => !POSES.has(t));
  assert.deepEqual(missing, []);
});

test('the registry has no entries that nothing uses (outside the allowlist)', () => {
  const unused = [...POSES.keys()].filter((t) => !usedPoseTypes.has(t) && !UNUSED_ALLOWLIST.has(t));
  assert.deepEqual(unused, []);
});

test('allowlist entries are real registry entries that are still unused', () => {
  for (const type of UNUSED_ALLOWLIST.keys()) {
    assert.ok(POSES.has(type), `${type} is allowlisted but not in the registry`);
    assert.ok(!usedPoseTypes.has(type), `${type} is now used; drop it from the allowlist`);
  }
});

test('every registry handler is a function and draws a frame', () => {
  for (const [type, handler] of POSES) {
    assert.equal(typeof handler, 'function', type);
    const frame = BiomechanicalStickAnimator.computePose(type, 300, { side: 'right' });
    assert.equal(frame.poseType, type);
    assert.ok(frame.limbs.length > 0, `${type} produced no limbs`);
  }
});

test('unknown poseType keeps falling back to the running pose', () => {
  const run = BiomechanicalStickAnimator.computePose('run', 123, null);
  for (const type of ['definitely_not_a_pose', 'toString', '__proto__', '']) {
    const frame = BiomechanicalStickAnimator.computePose(type, 123, null);
    assert.deepEqual({ ...frame, poseType: 'run' }, run);
  }
});
