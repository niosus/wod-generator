// The kinematics audit must catch figures that jump between frames or leave the
// canvas, and the side plank must keep its shape (which no motion rule covers).
import './setup-globals.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { BiomechanicalStickAnimator } = await import('../src/core/index.js');

/** Audits a copy of a real pose after `change(frame, ms)` has altered each frame. */
function auditAltered(poseType, change) {
  const { violations } = BiomechanicalStickAnimator.validatePose.call(
    {
      computePose(type, ms, options) {
        const frame = BiomechanicalStickAnimator.computePose(type, ms, options);
        change(frame, ms);
        return frame;
      }
    },
    poseType
  );
  return violations;
}

/** Moves the whole figure, so bones keep their length. */
function shift(frame, dx, dy) {
  const t = frame.torso;
  for (const part of ['hip', 'shoulder', 'head']) {
    t[`${part}X`] += dx;
    t[`${part}Y`] += dy;
  }
  for (const limb of frame.limbs) {
    for (const x of ['x1', 'jx', 'x2']) limb[x] += dx;
    for (const y of ['y1', 'jy', 'y2']) limb[y] += dy;
  }
}

test('an unaltered pose passes', () => {
  assert.deepEqual(
    auditAltered('air_squat', () => {}),
    []
  );
});

test('a jump halfway through the loop is caught', () => {
  const found = auditAltered('air_squat', (f, ms) => {
    if (ms % 2400 >= 1200) shift(f, 6, 0);
  });
  assert.ok(
    found.some((v) => /^at 1200ms: .* jumps 6\.\dpx$/.test(v)),
    found.join('\n')
  );
});

test('a jump at the seam of the loop is caught', () => {
  const found = auditAltered('air_squat', (f, ms) => shift(f, ((ms % 2400) / 2400) * 8, 0));
  assert.ok(
    found.some((v) => /^at 2400ms: .* jumps/.test(v)),
    found.join('\n')
  );
});

test('a fast but continuous movement is not a jump', () => {
  // The ball falls about 37px in one drawn frame
  assert.deepEqual(
    BiomechanicalStickAnimator.validatePose('med_ball_slam').violations.filter((v) =>
      v.includes('jumps')
    ),
    []
  );
});

test('a foot that snaps to another angle is caught', () => {
  const found = auditAltered('air_squat', (f, ms) => {
    for (const limb of f.limbs) {
      if (limb.kind === 'leg') limb.soleAngle = ms % 2400 >= 1000 ? -0.8 : 0;
    }
  });
  assert.ok(
    found.some((v) => v.includes('toes jumps')),
    found.join('\n')
  );
});

test('a head above the canvas is caught', () => {
  const found = auditAltered('air_squat', (f) => shift(f, 0, -60));
  assert.ok(
    found.some((v) => v.includes('head is cut off')),
    found.join('\n')
  );
});

for (const side of ['right', 'left']) {
  test(`side plank is one straight line (${side} side)`, () => {
    const f = BiomechanicalStickAnimator.computePose('side_plank', 0, { side });
    const mid = (a, b) => (a + b) / 2;
    const legs = f.limbs.filter((l) => l.kind === 'leg');
    for (const leg of legs) {
      const reach = Math.hypot(leg.x2 - leg.x1, leg.y2 - leg.y1);
      assert.ok(reach > 63.9, `${leg.name} is bent: hip to ankle is ${reach.toFixed(1)} of 64px`);
    }
    const t = f.frontTorso;
    const shoulder = [
      mid(t.leftShoulderX, t.rightShoulderX),
      mid(t.leftShoulderY, t.rightShoulderY)
    ];
    const hip = [mid(t.leftHipX, t.rightHipX), mid(t.leftHipY, t.rightHipY)];
    const ankle = [mid(legs[0].x2, legs[1].x2), mid(legs[0].y2, legs[1].y2)];
    const along = (hip[0] - shoulder[0]) / (ankle[0] - shoulder[0]);
    const sag = hip[1] - (shoulder[1] + along * (ankle[1] - shoulder[1]));
    assert.ok(Math.abs(sag) < 1, `hips are ${sag.toFixed(1)}px off the shoulder-ankle line`);
  });
}
